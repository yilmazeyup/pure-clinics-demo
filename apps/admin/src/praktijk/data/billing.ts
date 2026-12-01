import {
  addDays,
  dateKey,
  LASER_ZONES,
  openingHours,
  PRODUCTS,
  startOfDay,
  treatmentById,
  type LocationId,
  type ProductId,
  type TreatmentId,
} from '@pure-clinics/shared';

import { agendaNow, diaryOn } from '../../data/live';
import { between, pick, rng } from '../../data/random';
import {
  clientFor,
  codesOf,
  conditionOf,
  insurerById,
  type ConditionId,
  type InsurerId,
  type PracticeClient,
  type StaffId,
} from './core';
import type { BusinessDetails } from './business';
import { claimCodeNow, realDiagnosis, uuid4, uuidOk } from './codes';
import { seedGiftCards, type GiftCard } from './shared';

// Invoices, payments, insurer claims and the cash drawer of Pure Praktijk. Facturen & kassa and Declaraties share them
// through useShared('invoices' | 'claims' | …), so an insured invoice made final in one shows up as a claim in the other.
// Every person is fictional; amounts follow the clinic's own prices from @pure-clinics/shared.

/* ---------- Invoices ---------- */

export type PayMethod = 'pin' | 'cash' | 'account' | 'debit' | 'credit' | 'ideal' | 'gift';
/** The methods at the desk; a gift card is the seventh, chosen with its code. */
export const PAY_METHODS: Exclude<PayMethod, 'gift'>[] = ['pin', 'cash', 'account', 'debit', 'credit', 'ideal'];

export type LineRef =
  | { type: 'treatment'; id: TreatmentId }
  | { type: 'product'; id: ProductId }
  /** A laser package for one zone: pay for five, the sixth is free; sold like a product. */
  | { type: 'package'; zone: string }
  | { type: 'giftcard'; code: string }
  | { type: 'strip'; id: TreatmentId; strips: number };

/**
 * The insurer's coding of one line, fixed when the invoice is made final (Vektis GDS801 restitutienota, block 5b): the
 * day of the session, prestatiecodelijst and -code with the official description, the aanspraakcode, who gave it (her
 * AGB code and her name as on invoices) and the prestatiekoppelnummer, which is never used twice.
 */
export type LineCare = { date: Date; list: string; code: string; text: string; aanspraak: string; agb: string; by: string; koppel: string };

/**
 * `appt` links a treatment line to the agenda appointment it bills, so the agenda knows it is invoiced; `by` is who gave
 * that session (the appointment's practitioner) and `date` the day; `care` its coding once the invoice is final.
 */
export type InvoiceLine = {
  key: string;
  ref: LineRef;
  qty: number;
  unit: number;
  vat: 0 | 21;
  appt?: string;
  by?: StaffId;
  date?: Date;
  care?: LineCare;
  /** With the loyalty discount (data/loyalty.ts): the regular price; `unit` is then what is charged. */
  regular?: number;
};

/**
 * The insurer's data of a final zorgnota, fixed when it was made final (Vektis GDS801 blocks 1a, 4 and 5a): the practice
 * AGB code, the patient, her insurer with UZOVI number, the care trajectory with its start and diagnosis, and the
 * register numbers of the therapists (optional data, not read by insurers).
 */
export type InvoiceCare = {
  practiceAgb: string;
  patient: { name: string; birth: Date; bsn: string; policy: string; street: string; postcode: string; city: string };
  insurer: { uzovi: string; name: string };
  zt: string;
  start: Date | null;
  diagnosis: { list: string; code: string; text: string } | null;
  kp: { name: string; number: string }[];
};

export type InvoiceKind = 'invoice' | 'restitutie' | 'credit' | 'restnota' | 'products';
/** Who pays: the client, the client with a restitutienota for her insurer, or the insurer directly through Vecozo. */
export type Payer = 'client' | 'restitutie' | 'insurer';
export type InvoiceStatus = 'concept' | 'open' | 'paid' | 'insurer' | 'credited' | 'writtenOff';

export type Payment = { method: PayMethod; amount: number; at: Date; code?: string };

export type EpisodeRef = { condition: ConditionId; zt: string; start: Date; diagnosis: string };

export type Invoice = {
  id: string;
  /** Null while it is a concept; final invoices get the next number of the year. */
  number: string | null;
  kind: InvoiceKind;
  status: InvoiceStatus;
  payer: Payer;
  clientId: string;
  short: string;
  client: string;
  locationId: LocationId;
  practitioner: StaffId | null;
  date: Date;
  lines: InvoiceLine[];
  discount: { mode: 'pct' | 'eur'; value: number };
  payments: Payment[];
  episode: EpisodeRef | null;
  apptId?: string;
  creditOf?: string;
  reminded?: Date;
  /** Left open on purpose: paid later by bank transfer. */
  onAccount?: boolean;
  /** On a final invoice for insured care (restitutienota or a claim): the insurer's data as it was then. */
  care?: InvoiceCare;
  /** A diagnosis code typed at the desk for this invoice, over the episode's own. */
  diagnosis?: string;
  /** The loyalty discount (data/loyalty.ts): its percentage, or why the desk took it off this invoice. */
  loyalty?: { pct: number; off?: string; by?: string };
};

/**
 * A till sale to someone who is not a client of the register: no client file, no address, paid at once. It carries
 * this name (in Dutch, like the invoice itself) and an empty `short` and `clientId`.
 */
export const WALK_IN = 'Losse verkoop';
export const isWalkIn = (inv: Pick<Invoice, 'short'>) => !inv.short;

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Subtotal, discount, total, VAT per rate (prices include VAT), paid and still open. */
export function totals(inv: Invoice) {
  const gross = round2(inv.lines.reduce((s, l) => s + l.qty * l.unit, 0));
  const discount = round2(
    gross <= 0 ? 0 : inv.discount.mode === 'pct' ? (gross * Math.min(100, Math.max(0, inv.discount.value))) / 100 : Math.min(Math.max(0, inv.discount.value), gross),
  );
  const total = round2(gross - discount);
  const factor = gross ? total / gross : 1;
  const vat: Record<0 | 21, number> = { 0: 0, 21: 0 };
  for (const l of inv.lines) vat[l.vat] += (l.qty * l.unit * factor * l.vat) / (100 + l.vat);
  const paid = round2(inv.payments.reduce((s, p) => s + p.amount, 0));
  const open = inv.status === 'open' ? round2(total - paid) : 0;
  return { gross, discount, total, vat21: round2(vat[21]), net: round2(total - vat[21]), paid, open };
}

/**
 * The payment reminder for an open invoice, as it goes to the client: in Dutch (clients have no language of their own
 * yet), with the amount still open, where to pay and the business's name. Huidly sends it (functions/clientmail.js).
 */
export function paymentReminder(inv: Invoice, first: string, business: Pick<BusinessDetails, 'name' | 'iban'>): { subject: string; body: string } {
  const euro = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n);
  const day = (d: Date) => `${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}`;
  const name = (business.name ?? '').trim();
  const iban = (business.iban ?? '').replace(/\s+/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
  const body = [
    `Beste ${first},`,
    '',
    `Volgens onze administratie staat factuur ${inv.number ?? ''} van ${day(inv.date)} nog open: ${euro(totals(inv).open)}.`,
    iban
      ? `Wil je dit bedrag overmaken naar ${iban}${name ? ` ten name van ${name}` : ''}, onder vermelding van het factuurnummer?`
      : 'Wil je dit bedrag betalen onder vermelding van het factuurnummer?',
    '',
    'Heb je al betaald? Dan mag je deze mail vergeten.',
    '',
    'Met vriendelijke groet,',
    ...(name ? [name] : []),
  ].join('\n');
  return { subject: `Herinnering: factuur ${inv.number ?? ''}${name ? ` van ${name}` : ''}`, body };
}

export type VatReturn = {
  /** Rubriek 1a: turnover at 21% (without VAT) and the VAT on it. */
  high: { base: number; vat: number };
  /** Rubriek 1b: turnover at 9%; nothing the program sells has this rate now. */
  low: { base: number; vat: number };
  /** Exempt medical care received in the period: not in the return, shown for the overview. */
  exempt: number;
  /** Gift cards sold: no turnover yet (a multi-purpose voucher), VAT comes when they are spent. */
  vouchers: number;
  /** Everything received in the period. */
  received: number;
};

/**
 * The BTW-aangifte of a period on the kasstelsel, which a beauty or skin clinic has to use: VAT is due on what was
 * received in the period. Every payment counts in proportion to its invoice: its 21% part, its exempt part and the gift
 * cards sold on it; paying with a gift card is an ordinary payment for what is bought with it. Credit notes count back.
 */
export function vatReturn(invoices: Invoice[], from: Date, to: Date): VatReturn {
  const out: VatReturn = { high: { base: 0, vat: 0 }, low: { base: 0, vat: 0 }, exempt: 0, vouchers: 0, received: 0 };
  for (const inv of invoices) {
    if (!inv.number) continue;
    const sums = totals(inv);
    if (!sums.total) continue;
    const factor = sums.gross ? sums.total / sums.gross : 1;
    let high = 0;
    let exempt = 0;
    let vouchers = 0;
    for (const l of inv.lines) {
      const amount = l.qty * l.unit * factor;
      if (l.ref.type === 'giftcard') vouchers += amount;
      else if (l.vat === 21) high += amount;
      else exempt += amount;
    }
    for (const p of inv.payments) {
      const at = p.at.getTime();
      if (at < from.getTime() || at >= to.getTime()) continue;
      const share = p.amount / sums.total;
      out.high.base += (high * share) / 1.21;
      out.high.vat += high * share - (high * share) / 1.21;
      out.exempt += exempt * share;
      out.vouchers += vouchers * share;
      out.received += p.amount;
    }
  }
  const r = (n: number) => round2(n);
  return { high: { base: r(out.high.base), vat: r(out.high.vat) }, low: out.low, exempt: r(out.exempt), vouchers: r(out.vouchers), received: r(out.received) };
}

/** The quarter a day falls in: its first day, the first day after it, and when the return is due (the end of the next month). */
export function quarterOf(day: Date): { from: Date; to: Date; due: Date; label: string } {
  const q = Math.floor(day.getMonth() / 3);
  const from = new Date(day.getFullYear(), q * 3, 1);
  const to = new Date(day.getFullYear(), q * 3 + 3, 1);
  const due = new Date(day.getFullYear(), q * 3 + 4, 0);
  return { from, to, due, label: `Q${q + 1} ${day.getFullYear()}` };
}

/** The next invoice number of the year: 2026-0948 after 2026-0947. */
export function nextNumber(invoices: Invoice[], year: number): string {
  const max = invoices.reduce((m, i) => {
    const match = i.number && new RegExp(`^${year}-(\\d+)$`).exec(i.number);
    return match ? Math.max(m, Number(match[1])) : m;
  }, 0);
  return `${year}-${String(max + 1).padStart(4, '0')}`;
}

/* ---------- Products, packages and barcodes ---------- */

/** An EAN-13 in the 200 range, which shops use for their own items: never a real product's code. */
function ean(prefix: string, n: number): string {
  const body = `${prefix}${String(n).padStart(12 - prefix.length, '0')}`;
  const sum = body.split('').reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

export const PRODUCT_EAN: Record<ProductId, string> = Object.fromEntries(PRODUCTS.map((p, i) => [p.id, ean('20004', i + 1)])) as Record<ProductId, string>;

/** The laser zones sold as a 5+1 package at the desk. */
export const PACKAGE_ZONES = LASER_ZONES.filter((z) => ['armpits', 'upperlip', 'bikini', 'halflegs', 'legs'].includes(z.id));
export const PACKAGE_EAN: Record<string, string> = Object.fromEntries(PACKAGE_ZONES.map((z, i) => [z.id, ean('20005', i + 1)]));
/** Five sessions paid, six given: packagePrice() per session times six. */
export const packageTotal = (zone: string) => (LASER_ZONES.find((z) => z.id === zone)?.price ?? 0) * 5;

export function lineFor(ref: LineRef, qty = 1): InvoiceLine {
  const key = `${ref.type}-${Math.random().toString(36).slice(2, 9)}`;
  switch (ref.type) {
    case 'treatment': {
      const t = treatmentById(ref.id);
      return { key, ref, qty, unit: t.priceFrom, vat: codesOf(t).vat };
    }
    case 'product':
      return { key, ref, qty, unit: PRODUCTS.find((p) => p.id === ref.id)?.price ?? 0, vat: 21 };
    case 'package':
      return { key, ref, qty, unit: packageTotal(ref.zone), vat: 21 };
    case 'giftcard':
      // A gift card is a voucher, not a sale yet: VAT is due when it is spent.
      return { key, ref, qty, unit: 0, vat: 0 };
    case 'strip': {
      const t = treatmentById(ref.id);
      return { key, ref, qty, unit: t.priceFrom * (ref.strips - 1), vat: codesOf(t).vat };
    }
  }
}

/**
 * What a scanned or typed code is: a product by the barcode in the product list (Voorraad › Productlijst, where the
 * maker's EAN can be entered), a product or laser package by the till's own in-store code, or nothing.
 */
export function byBarcode(code: string, catalog?: Partial<Record<ProductId, { barcode: string; deleted?: boolean }>>): LineRef | null {
  const clean = code.replace(/\D/g, '');
  if (!clean) return null;
  const listed = catalog ? (Object.keys(catalog) as ProductId[]).find((id) => !catalog[id]?.deleted && catalog[id]?.barcode.replace(/\D/g, '') === clean) : undefined;
  if (listed) return { type: 'product', id: listed };
  const product = (Object.keys(PRODUCT_EAN) as ProductId[]).find((id) => PRODUCT_EAN[id] === clean);
  if (product) return { type: 'product', id: product };
  const zone = Object.keys(PACKAGE_EAN).find((z) => PACKAGE_EAN[z] === clean);
  return zone ? { type: 'package', zone } : null;
}

/* ---------- Claims ---------- */

export type ClaimStatus = 'ready' | 'sent' | 'approved' | 'partial' | 'rejected' | 'credited' | 'resubmitted';

/** The return codes of the built-in example claims (demo codes in the style of Vecozo's retour information). */
export type ReasonCode = '8016' | '8264' | '8462' | '8091' | '8521' | '8530';

export type Claim = {
  id: string;
  side: 'debit' | 'credit';
  invoiceId: string | null;
  invoiceNumber: string | null;
  clientId: string;
  short: string;
  client: string;
  bsn: string;
  insurer: InsurerId;
  locationId: LocationId;
  /** Who gave the treatment; null only on a claim whose invoice named nobody. */
  practitioner: StaffId | null;
  /** The day the treatment was given. */
  date: Date;
  treatment: TreatmentId;
  /** Prestatiecodelijst (075 or 073) and the official description of the prestatiecode; absent on claims made before. */
  list?: string;
  text?: string;
  prestatie: string;
  aanspraak: string;
  /** The AGB codes as they were when the invoice was made final: the therapist's and the practice's. */
  agb?: string;
  practiceAgb?: string;
  koppel?: string;
  diagnosis: string;
  zt: string;
  /** Start of the care trajectory; must lie on or before the service date. */
  start: Date;
  /** Care begun at another practice: aanspraakcode 008 with the start date there. */
  code008: boolean;
  entitlementStart: Date | null;
  amount: number;
  approved: number | null;
  status: ClaimStatus;
  /** Only on the built-in example claims; a real answer carries the insurer's own words in `note`. */
  reason: ReasonCode | null;
  /** The insurer's reason for a part paid or a rejection, as the clinic typed it from the answer. */
  note?: string;
  batch: string | null;
  /** The day the clinic handed the claim in (Huidly has no Vecozo link yet, so the clinic does it itself). */
  sentAt: Date | null;
  /** The day the clinic entered the insurer's answer. */
  answeredAt?: Date | null;
  creditOf: string | null;
  resubmitOf: string | null;
  /** What happened to the part an insurer did not pay: billed to the client as a restnota, or written off. */
  rest: 'nota' | 'writtenOff' | null;
  restCredited: boolean;
};

/**
 * An answer for the built-in example claims only (the demo accounts): a start date after the service date is always
 * rejected, otherwise mostly approved. Real answers are entered by the clinic from what the insurer sent.
 */
export function outcome(c: Claim): Pick<Claim, 'status' | 'approved' | 'reason'> {
  if (c.side === 'credit') return { status: 'approved', approved: c.amount, reason: null };
  if (c.start.getTime() > startOfDay(c.date).getTime() + 86_399_000) return { status: 'rejected', approved: 0, reason: '8016' };
  const r = rng(`outcome-${c.id}`)();
  if (r < 0.7) return { status: 'approved', approved: c.amount, reason: null };
  if (r < 0.86) return { status: 'partial', approved: round2(c.amount * (r < 0.78 ? 0.75 : 0.8)), reason: r < 0.78 ? '8521' : '8530' };
  return { status: 'rejected', approved: 0, reason: pick(rng(`reason-${c.id}`), ['8264', '8462', '8091'] as const) };
}

/* ---------- Cash drawer ---------- */

export type CashCategory = 'supplies' | 'flowers' | 'cleaning' | 'postage' | 'change' | 'deposit';
export type CashBooking = {
  id: string;
  locationId: LocationId;
  date: Date;
  kind: 'expense' | 'income' | 'deposit';
  /** Seeded bookings carry a category (translated); ones typed in the demo carry their own text. */
  category: CashCategory | null;
  text: string | null;
  method: 'cash' | 'bank';
  amount: number;
};

export type CashCheck = {
  id: string;
  locationId: LocationId;
  start: Date;
  description: string | null;
  startBalance: number;
  included: string[];
  recount: number | null;
  status: 'active' | 'final';
  finalisedAt: Date | null;
  difference: number | null;
};

/** A cash movement for the check: invoices paid in cash and the drawer's own bookings, with a sign. */
export type CashMove = { id: string; date: Date; amount: number; invoice?: Invoice; booking?: CashBooking };

export function cashMoves(invoices: Invoice[], bookings: CashBooking[], locationId: LocationId, from: Date): CashMove[] {
  const moves: CashMove[] = [];
  for (const inv of invoices) {
    if (inv.locationId !== locationId) continue;
    inv.payments.forEach((p, i) => {
      if (p.method === 'cash' && p.at >= from) moves.push({ id: `pay-${inv.id}-${i}`, date: p.at, amount: p.amount, invoice: inv });
    });
  }
  for (const b of bookings) {
    if (b.locationId !== locationId || b.method !== 'cash' || b.date < from) continue;
    moves.push({ id: b.id, date: b.date, amount: b.kind === 'income' ? b.amount : -b.amount, booking: b });
  }
  return moves.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/* ---------- Strip cards and layout ---------- */

export type StripCard = { id: string; clientId: string; short: string; client: string; treatment: TreatmentId; strips: number; used: number; bought: Date; locationId: LocationId };

export type GiftUse = { date: Date; amount: number; invoice: string };

export type InvoiceLayout = {
  logo: 'start' | 'center' | 'end';
  accent: string;
  /** Null shows the standard closing line in the reader's language. */
  footer: string | null;
  showAgb: boolean;
  showIban: boolean;
  showKvk: boolean;
  term: number;
};

export const ACCENTS = ['#3F3128', '#6F3A22', '#2F4A3C', '#9B6B5A', '#5A6B7A'];
export const DEFAULT_LAYOUT: InvoiceLayout = { logo: 'start', accent: ACCENTS[1], footer: null, showAgb: true, showIban: true, showKvk: true, term: 14 };

/* ---------- Seeds ---------- */

/** The episode an invoice belongs to: the client's own one for this treatment, or the usual one for its condition. */
export function episodeFor(client: PracticeClient, treatment: TreatmentId): EpisodeRef {
  const own = client.episodes.find((e) => e.treatment === treatment) ?? client.episodes.find((e) => conditionOf(treatment).id === e.condition);
  const condition = conditionOf(treatment);
  if (own) {
    const diagnosis = realDiagnosis((own as { diagnosis?: string }).diagnosis) || condition.diagnosis;
    return { condition: own.condition, zt: zorgtraject(own.zt), start: own.start, diagnosis };
  }
  const r = rng(`ep-${client.id}-${condition.id}`);
  return { condition: condition.id, zt: uuid4(r), start: client.since, diagnosis: condition.diagnosis };
}

/** A care trajectory number as Vektis wants it (a UUID); an old "ZT-2026-12345" always becomes the same UUID. */
export const zorgtraject = (zt: string) => (uuidOk(zt) ? zt : uuid4(rng(`zt-${zt}`)));

/**
 * Who pays for a treatment for this client: only a treatment with an insurer's code can be insured; it goes to the
 * insurer when Pure has a contract with it, else the client gets a restitutienota.
 */
export function payerFor(client: PracticeClient, treatment: TreatmentId, roll: number): Payer {
  if (!claimCodeNow(treatment) || roll > 0.6) return 'client';
  return insurerById(client.insurer).contracted ? 'insurer' : 'restitutie';
}

/**
 * The claim for a final insured invoice: its first treatment line, with the codes fixed on the invoice (or, for invoices
 * from before, the codes as they stand now) and the practitioner who gave that session.
 */
export function claimFrom(inv: Invoice, client: PracticeClient, id: string): Claim {
  const treatmentLine = inv.lines.find((l) => l.ref.type === 'treatment');
  const treatment = treatmentLine?.ref.type === 'treatment' ? treatmentLine.ref.id : 'acne';
  const codes = codesOf(treatmentById(treatment));
  const episode = inv.episode ?? episodeFor(client, treatment);
  const care = treatmentLine?.care;
  const practitioner = treatmentLine?.by ?? inv.practitioner ?? client.episodes.find((e) => e.treatment === treatment)?.practitioner ?? null;
  return {
    id,
    side: 'debit',
    invoiceId: inv.id,
    invoiceNumber: inv.number,
    clientId: client.id,
    short: client.short,
    client: `${client.first} ${client.last}`,
    bsn: client.bsn,
    insurer: client.insurer,
    locationId: inv.locationId,
    practitioner,
    date: care?.date ?? inv.date,
    treatment,
    list: care?.list ?? codes.list,
    text: care?.text ?? codes.text,
    prestatie: care?.code ?? codes.prestatie,
    aanspraak: care?.aanspraak ?? codes.aanspraak,
    agb: care?.agb,
    practiceAgb: inv.care?.practiceAgb,
    koppel: care?.koppel,
    diagnosis: inv.care?.diagnosis?.code ?? realDiagnosis(episode.diagnosis),
    zt: inv.care?.zt ?? zorgtraject(episode.zt),
    start: inv.care?.start ?? episode.start,
    code008: false,
    entitlementStart: null,
    amount: totals(inv).total,
    approved: null,
    status: 'ready',
    reason: null,
    batch: null,
    sentAt: null,
    creditOf: null,
    resubmitOf: null,
    rest: null,
    restCredited: false,
  };
}

const WEIGHTED_METHODS: PayMethod[] = ['pin', 'pin', 'pin', 'pin', 'pin', 'pin', 'pin', 'cash', 'cash', 'cash', 'ideal', 'ideal', 'credit', 'debit'];

export type BillingSeed = { invoices: Invoice[]; claims: Claim[]; bookings: CashBooking[]; checks: CashCheck[]; strips: StripCard[]; giftUses: Record<string, GiftUse[]> };

let cache: { key: string; agenda: unknown; seed: BillingSeed } | null = null;

/**
 * The last two weeks at the desk, the same on every load: an invoice for every finished appointment (today only those
 * that ended an hour ago; the rest still wait to be invoiced), claims for insured care, and the drawer's own bookings.
 */
export function seedBilling(today: Date, now: Date): BillingSeed {
  const key = dateKey(today);
  // The invoices follow the agenda as it stands, moves and new appointments included.
  const agenda = agendaNow();
  if (cache?.key === key && cache.agenda === agenda) return cache.seed;
  const invoices: Invoice[] = [];
  const claims: Claim[] = [];
  const cutoff = now.getTime() - 60 * 60_000;

  for (let offset = -13; offset <= 0; offset++) {
    const day = addDays(today, offset);
    for (const a of diaryOn(day, agenda)) {
      if (offset === 0 && a.end.getTime() > cutoff) continue;
      const r = rng(`inv-${a.id}`);
      const client = clientFor(a.client, a.clinic, today);
      const payer = a.price === 0 ? 'client' : payerFor(client, a.treatment.id, r());
      const lines: InvoiceLine[] = [{ ...lineFor({ type: 'treatment', id: a.treatment.id }), unit: a.price, appt: a.id, by: a.specialist.id, date: a.start }];
      // About one in eight takes the recommended aftercare home on the same invoice.
      if (payer === 'client' && a.price > 0 && r() < 0.13) lines.push(lineFor({ type: 'product', id: pick(r, ['zo-spf', 'zo-cleanser', 'laser-aftercare-set', 'wiqo-cream'] as const) }));
      // One in twenty-five goes on account; after ten days the transfer has come in.
      const method = r() < 0.04 && a.price > 0 && offset > -10 ? 'account' : pick(r, WEIGHTED_METHODS);
      const inv: Invoice = {
        id: `inv-${a.id}`,
        number: null,
        kind: payer === 'restitutie' ? 'restitutie' : 'invoice',
        status: payer === 'insurer' ? 'insurer' : a.price === 0 ? 'paid' : method === 'account' ? 'open' : 'paid',
        payer,
        clientId: client.id,
        short: client.short,
        client: `${client.first} ${client.last}`,
        locationId: a.clinic,
        practitioner: a.specialist.id,
        date: a.end,
        lines,
        discount: { mode: 'pct', value: r() < 0.06 ? 10 : 0 },
        payments: [],
        episode: episodeFor(client, a.treatment.id),
        apptId: a.id,
        onAccount: method === 'account' && payer !== 'insurer',
      };
      if (inv.status === 'paid' && a.price > 0) inv.payments = [{ method, amount: totals(inv).total, at: new Date(a.end.getTime() + 4 * 60_000) }];
      invoices.push(inv);
    }
  }
  invoices.sort((x, y) => x.date.getTime() - y.date.getTime());
  invoices.forEach((inv, i) => (inv.number = `${today.getFullYear()}-${String(820 + i).padStart(4, '0')}`));

  // Insured care at a contracted insurer: a claim per invoice; older ones are already answered.
  for (const inv of invoices) {
    if (inv.payer !== 'insurer') continue;
    const client = clientFor(inv.short, inv.locationId, today);
    const claim = claimFrom(inv, client, `cl-${inv.id}`);
    const age = Math.round((today.getTime() - startOfDay(inv.date).getTime()) / 86_400_000);
    if (age >= 6) {
      claim.batch = `VZ-${dateKey(addDays(inv.date, 2)).replace(/-/g, '').slice(2)}`;
      claim.sentAt = addDays(inv.date, 2);
      Object.assign(claim, outcome(claim));
    } else if (age >= 3) {
      claim.batch = `VZ-${dateKey(addDays(inv.date, 1)).replace(/-/g, '').slice(2)}`;
      claim.sentAt = addDays(inv.date, 1);
      claim.status = 'sent';
    }
    claims.push(claim);
  }
  // One claim whose care trajectory was entered with a start date after the treatment: it came back rejected.
  const wrong = claims.find((c) => c.status === 'approved');
  if (wrong) {
    wrong.start = addDays(wrong.date, 3);
    Object.assign(wrong, outcome(wrong));
  }

  // Two corrections on the credit side: one already processed, one waiting to go out.
  const done = claims.filter((c) => c.status === 'approved' && c.date < addDays(today, -7));
  done.slice(0, 2).forEach((c, i) => {
    c.status = 'credited';
    claims.push({
      ...c,
      id: `${c.id}-cr`,
      side: 'credit',
      amount: -c.amount,
      approved: i === 0 ? -c.amount : null,
      status: i === 0 ? 'approved' : 'ready',
      batch: i === 0 ? c.batch : null,
      sentAt: i === 0 ? addDays(c.date, 4) : null,
      creditOf: c.id,
    });
  });
  // One restitutienota whose care trajectory was entered after the treatment: the GDS check flags it.
  const nota = invoices.filter((i) => i.kind === 'restitutie' && i.episode).slice(-2)[0];
  if (nota?.episode) nota.episode = { ...nota.episode, start: addDays(nota.date, 2) };

  // A concept from yesterday that nobody made final, and two credit invoices.
  // Preferably insured care, so the concept shows the choice between client, restitutienota and insurer.
  const earlier = [...invoices].reverse().filter((i) => i.status === 'paid' && startOfDay(i.date) < today && i.lines[0].unit > 0);
  const yesterday = earlier.find((i) => i.lines[0].ref.type === 'treatment' && claimCodeNow(i.lines[0].ref.id)) ?? earlier[0];
  if (yesterday) {
    yesterday.number = null;
    yesterday.status = 'concept';
    yesterday.payments = [];
  }
  const withProduct = invoices.filter((i) => i.status === 'paid' && i.lines.some((l) => l.ref.type === 'product')).slice(0, 1);
  for (const original of withProduct) {
    original.status = 'credited';
    const product = original.lines.find((l) => l.ref.type === 'product')!;
    invoices.push({
      ...original,
      id: `cr-${original.id}`,
      number: `${today.getFullYear()}-${String(820 + invoices.length).padStart(4, '0')}`,
      kind: 'credit',
      status: 'paid',
      date: addDays(original.date, 1),
      lines: [{ ...product, key: `${product.key}-cr`, qty: -product.qty }],
      discount: { mode: 'pct', value: 0 },
      payments: [{ method: original.payments[0]?.method ?? 'pin', amount: -product.unit, at: addDays(original.date, 1) }],
      creditOf: original.number ?? undefined,
    });
  }

  const bookings = seedBookings(today);
  const checks: CashCheck[] = [
    {
      id: 'kc-nm-1',
      locationId: 'nijmegen',
      start: addDays(today, -6),
      description: null,
      startBalance: 250,
      included: [],
      recount: null,
      status: 'active',
      finalisedAt: null,
      difference: null,
    },
    {
      id: 'kc-nm-0',
      locationId: 'nijmegen',
      start: addDays(today, -34),
      description: null,
      startBalance: 300,
      included: [],
      recount: 312.4,
      status: 'final',
      finalisedAt: addDays(today, -7),
      difference: 0,
    },
    {
      id: 'kc-ud-0',
      locationId: 'uden',
      start: addDays(today, -30),
      description: null,
      startBalance: 150,
      included: [],
      recount: 182.15,
      status: 'final',
      finalisedAt: addDays(today, -9),
      difference: -2.5,
    },
  ];
  // Part of the open check is already ticked off.
  const firstMoves = cashMoves(invoices, bookings, 'nijmegen', checks[0].start).slice(0, 3);
  checks[0].included = firstMoves.map((m) => m.id);

  const seed: BillingSeed = { invoices, claims, bookings, checks, strips: seedStrips(today), giftUses: seedGiftUses(seedGiftCards(today)) };
  cache = { key, agenda, seed };
  return seed;
}

function seedBookings(today: Date): CashBooking[] {
  const out: CashBooking[] = [];
  const r = rng('pk-cash');
  const plan: [CashBooking['kind'], CashCategory, number, number][] = [
    ['expense', 'supplies', 12.4, -1],
    ['expense', 'flowers', 24.95, -2],
    ['expense', 'cleaning', 18.7, -4],
    ['expense', 'postage', 9.6, -5],
    ['deposit', 'deposit', 400, -3],
    ['income', 'change', 50, -6],
    ['expense', 'supplies', 8.35, -8],
    ['deposit', 'deposit', 350, -10],
  ];
  for (const locationId of ['nijmegen', 'uden'] as LocationId[]) {
    plan.forEach(([kind, category, amount, offset], i) => {
      let day = addDays(today, offset);
      while (!openingHours(day, locationId)) day = addDays(day, -1);
      const at = new Date(day);
      at.setHours(between(r, 10, 16), pick(r, [0, 15, 30, 45]));
      out.push({
        id: `cb-${locationId}-${i}`,
        locationId,
        date: at,
        kind,
        category,
        text: null,
        method: kind === 'deposit' ? 'cash' : r() < 0.8 ? 'cash' : 'bank',
        amount: locationId === 'uden' ? round2(amount * 0.6) : amount,
      });
    });
  }
  return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

function seedStrips(today: Date): StripCard[] {
  const r = rng('pk-strips');
  const plans: [string, LocationId, TreatmentId][] = [
    ['Noor K.', 'nijmegen', 'acne'],
    ['Lina V.', 'nijmegen', 'epilation'],
    ['Fleur de V.', 'uden', 'deepclean'],
    ['Amira S.', 'nijmegen', 'massage'],
  ];
  return plans.map(([short, locationId, treatment], i) => {
    const client = clientFor(short, locationId, today);
    return {
      id: `strip-${i}`,
      clientId: client.id,
      short,
      client: `${client.first} ${client.last}`,
      treatment,
      strips: 8,
      used: between(r, 1, 7),
      bought: addDays(today, -between(r, 20, 140)),
      locationId,
    };
  });
}

function seedGiftUses(cards: GiftCard[]): Record<string, GiftUse[]> {
  const uses: Record<string, GiftUse[]> = {};
  cards.forEach((c, i) => {
    const spent = c.amount - c.balance;
    if (spent > 0) uses[c.code] = [{ date: addDays(c.issued, 9 + (i % 5) * 6), amount: spent, invoice: `2026-${String(700 + i * 9).padStart(4, '0')}` }];
  });
  return uses;
}

/** A fresh eight-digit code that is not on any card yet. */
export function newGiftCode(cards: GiftCard[]): string {
  for (;;) {
    const code = String(10000000 + Math.floor(Math.random() * 90000000));
    if (!cards.some((c) => c.code === code)) return code;
  }
}

/** 1234 5678, easier to read out at the desk. */
export const groupCode = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;
