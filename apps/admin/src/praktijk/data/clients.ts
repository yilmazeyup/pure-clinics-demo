import { addDays } from '@pure-clinics/shared';

import { between, pick, rng } from '../../data/random';
import type { InsurerId, PracticeClient } from './core';

// The client register of Pure Praktijk: membership, the duplicates the register spots, and a new client typed in by
// hand with the check whether she is already there.

/* ---------- Membership ---------- */

/** Members of the app since a date after they became a client. */
export function memberSince(client: PracticeClient, today: Date): Date {
  const r = rng(`pk-member-${client.id}`);
  const span = Math.max(1, Math.round((today.getTime() - client.since.getTime()) / 86400000));
  return addDays(client.since, Math.min(span - 1, between(r, 0, Math.min(span, 420))));
}

/* ---------- Duplicates ---------- */

export type DuplicatePair = { a: string; b: string; reasons: ('birth' | 'name' | 'email')[] };

const SECOND = ['de Wit', 'Smits', 'Kramer'];

/**
 * A few clients who booked online a second time with a slightly different name or email: the register keeps them
 * apart until someone merges them. The copies have no BSN and no episodes, as after an online booking.
 */
export function seedDuplicates(base: PracticeClient[], today: Date): { clients: PracticeClient[]; pairs: DuplicatePair[] } {
  const r = rng('pk-duplicates');
  const pool = base.filter((c) => c.episodes.length > 0);
  const clients: PracticeClient[] = [];
  const pairs: DuplicatePair[] = [];
  const used = new Set<string>();
  for (let i = 0; i < 3 && pool.length; i++) {
    let original = pick(r, pool);
    for (let tries = 0; used.has(original.id) && tries < 20; tries++) original = pick(r, pool);
    if (used.has(original.id)) break;
    used.add(original.id);
    const variant = i % 3;
    const last = variant === 0 ? `${original.last}-${SECOND[i]}` : original.last;
    const first = variant === 1 ? original.first.slice(0, -1) + original.first.slice(-1).repeat(2) : original.first;
    const email =
      variant === 2
        ? `${original.first[0].toLowerCase()}.${original.email.split('@')[0].split('.').pop()}@example.com`
        : original.email.replace('@', variant === 0 ? '1@' : '@');
    const copy: PracticeClient = {
      ...original,
      id: `${original.id}-dup`,
      first,
      last,
      email,
      phone: `06 0000 ${String(between(r, 1000, 9999))}`,
      bsn: '',
      policy: variant === 1 ? original.policy : '',
      since: addDays(today, -between(r, 1, 20)),
      cameVia: 'website',
      member: false,
      allergies: [],
      episodes: [],
      flags: { newsletter: false, sms: true, email: true, share: false },
    };
    clients.push(copy);
    const reasons: DuplicatePair['reasons'] = ['birth'];
    if (variant !== 2) reasons.push('name');
    if (variant !== 1) reasons.push('email');
    pairs.push({ a: original.id, b: copy.id, reasons });
  }
  return { clients, pairs };
}

/* ---------- A new client, typed in by hand ---------- */

/** What the front desk types in for a new client, as the client gives it. */
export type ClientDetails = {
  first: string;
  last: string;
  street: string;
  postcode: string;
  city: string;
  insurer: InsurerId;
  policy: string;
  bsn: string;
};

export type DuplicateReason = DuplicatePair['reasons'][number] | 'bsn';
export type DuplicateHit = { client: PracticeClient; reasons: DuplicateReason[] };

/** Lower case, without accents, spaces or dashes: "Bakker-de Wit" and "bakker de wit" are the same. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '');

/** Two names that are the same or one is the start of the other ("Anna" and "Annaa", "Bakker" and "Bakker-de Wit"). */
const alike = (a: string, b: string) => {
  const x = plain(a);
  const y = plain(b);
  return x.length > 0 && y.length > 0 && (x === y || (Math.min(x.length, y.length) >= 3 && (x.startsWith(y) || y.startsWith(x))));
};

/**
 * Who in the register is probably the person being typed in: the same birth date with a name that looks the same, the
 * same e-mail address, or the same BSN. Checked against what is typed only; nothing is asked anywhere else.
 */
export function findDuplicate(
  typed: { first: string; last: string; birth: Date | null; email: string; bsn: string },
  known: PracticeClient[],
): DuplicateHit | null {
  const email = typed.email.trim().toLowerCase();
  const bsn = typed.bsn.trim();
  let best: DuplicateHit | null = null;
  for (const c of known) {
    const reasons: DuplicateReason[] = [];
    if (typed.birth && c.birth.getTime() === typed.birth.getTime() && alike(c.first, typed.first) && alike(c.last, typed.last)) reasons.push('birth', 'name');
    if (email && c.email.trim().toLowerCase() === email) reasons.push('email');
    if (bsn.length === 9 && c.bsn === bsn) reasons.push('bsn');
    if (reasons.length && (!best || reasons.length > best.reasons.length)) best = { client: c, reasons };
  }
  return best;
}

/** A new, empty client file from what was typed in. */
export function newClient(person: ClientDetails, birth: Date, extra: Pick<PracticeClient, 'locationId' | 'cameVia' | 'flags' | 'email' | 'phone'>, today: Date): PracticeClient {
  const first = person.first.trim();
  const last = person.last.trim();
  return {
    id: `new-${Date.now().toString(36)}`,
    short: `${first} ${last[0] ?? ''}.`,
    first,
    last,
    birth,
    email: extra.email.trim(),
    phone: extra.phone.trim(),
    bsn: person.bsn.trim(),
    insurer: person.insurer,
    policy: person.policy.trim(),
    street: person.street.trim(),
    postcode: person.postcode.trim(),
    city: person.city.trim(),
    locationId: extra.locationId,
    since: today,
    cameVia: extra.cameVia,
    flags: extra.flags,
    member: false,
    allergies: [],
    episodes: [],
  };
}

/** Parses dd-mm-jjjj (or d-m-jjjj, with / or .) into a date; null when it is not a real day. */
export function parseDmy(text: string): Date | null {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text.trim());
  if (!m) return null;
  const date = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return date.getDate() === Number(m[1]) && date.getMonth() === Number(m[2]) - 1 ? date : null;
}

export type Duplicates = { clients: PracticeClient[]; pairs: DuplicatePair[] };

/**
 * The client register as Cliënten shows it: everyone in the agenda's window, the duplicates waiting to be merged and the
 * clients added by hand, with the edits and removals applied. The business's own admin builds the very same list from
 * the same pieces kept at Huidly (clients, clients:duplicates, clients:edits, clients:removed).
 */
export function registerOf(
  base: PracticeClient[],
  added: PracticeClient[],
  dups: Duplicates,
  edits: Record<string, Partial<PracticeClient>>,
  removed: string[],
): PracticeClient[] {
  const gone = new Set(removed);
  const all = [...added, ...base, ...dups.clients].filter((c) => !gone.has(c.id));
  return all.map((c) => (edits[c.id] ? { ...c, ...edits[c.id] } : c));
}
