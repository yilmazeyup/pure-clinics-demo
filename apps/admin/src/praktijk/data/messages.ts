import { LOCATIONS, productsAfter, treatmentInfo, type LocationId, type Treatment, type TreatmentId } from '@pure-clinics/shared';
import { useCallback } from 'react';

import { isExampleAddress } from '../../data/clientMail';
import { useSharedValue } from '../../data/sharedStore';
import { seedBusiness, type BusinessDetails } from './business';
import { clientById, clientFor, type PracticeClient, type StaffId } from './core';
import { PORTAL_KEY, webAddress } from './portal';

// Berichten: the texts the business mails its clients, who gets a reminder, and the team's notepad. Everything here is
// kept at Huidly as pieces (messages.templates, messages.reminders, messages.reminded, messages.notes), so the whole team
// sees the same and nothing is lost on reload. Mail itself goes through data/clientMail.ts.
//
// Clients get their mail in Dutch: a client has no language of her own yet. So the standard texts below are Dutch
// whatever language the program is shown in, and a team member edits exactly what the client will read.

/* ---------- Placeholders ---------- */

// Placeholders a clinic types into a message, the way SkinAdmin and most mail tools write them. They are system tokens:
// the same in every language, filled in with the client's details when a message goes out.
export const TOKENS = ['voornaam', 'voorletters', 'tussenvoegsel', 'achternaam', 'datum', 'tijd', 'behandeling', 'locatie', 'specialist', 'link'] as const;
export type Token = (typeof TOKENS)[number];

export const token = (name: Token) => `{${name}}`;

/** Replaces every token in a text with sample or real values. */
export function fill(text: string, values: Partial<Record<Token, string>>): string {
  return text.replace(/\{(\w+)\}/g, (match, name: string) => values[name as Token] ?? match);
}

/* ---------- Standard texts ---------- */

export type TemplateId = 'reminderEmail' | 'followUp' | 'intakeForm' | 'review';
export const TEMPLATE_IDS: TemplateId[] = ['reminderEmail', 'followUp', 'intakeForm', 'review'];

/** A changed text; null keeps the standard one. */
export type TemplateDraft = { subject: string | null; body: string | null };
export type TemplateEdits = Partial<Record<TemplateId, TemplateDraft>>;
export const TEMPLATES_KEY = 'messages.templates';

/** The standard texts, in Dutch, signed with the business's name. */
export function standardTemplate(id: TemplateId, zaak: string): { subject: string; body: string } {
  const team = zaak ? `Team ${zaak}` : 'Het team';
  switch (id) {
    case 'reminderEmail':
      return {
        subject: 'Herinnering: je afspraak op {datum} om {tijd}',
        body: `Beste {voornaam},\n\nEen herinnering aan je afspraak voor {behandeling} op {datum} om {tijd} in {locatie}, bij {specialist}.\n\nKun je niet komen? Laat het ons uiterlijk 24 uur vooraf weten: antwoord gewoon op deze mail.\n\nTot dan,\n${team}`,
      };
    case 'followUp':
      return {
        subject: 'Tijd voor je volgende {behandeling}',
        body: `Beste {voornaam},\n\nJe vorige {behandeling} is alweer een tijdje geleden. Voor het beste resultaat plan je nu je volgende afspraak.\n\nAntwoord op deze mail, dan zoeken we samen een moment.\n\nHartelijke groet,\n${team}`,
      };
    case 'intakeForm':
      return {
        subject: 'Wil je je intakeformulier invullen?',
        body: `Beste {voornaam},\n\nOver een paar dagen kom je voor het eerst bij ons. Wil je vooraf het intakeformulier invullen? Het kost een paar minuten en dan hebben we meer tijd voor jou.\n\n{link}\n\nTot snel,\n${team}`,
      };
    case 'review':
      return {
        subject: zaak ? `Hoe was je bezoek aan ${zaak}?` : 'Hoe was je bezoek?',
        body: `Beste {voornaam},\n\nBedankt voor je bezoek aan {locatie}. Zou je in één minuut willen vertellen hoe je het vond? Daar worden wij en andere cliënten blij van.\n\n{link}\n\n${team}`,
      };
  }
}

/** The text as the team has it now: the changed subject and body, else the standard ones. */
export function templateOf(id: TemplateId, edits: TemplateEdits | undefined, zaak: string): { subject: string; body: string } {
  const standard = standardTemplate(id, zaak);
  const draft = edits?.[id];
  return { subject: draft?.subject ?? standard.subject, body: draft?.body ?? standard.body };
}

/* ---------- The client's details, in Dutch ---------- */

const NL_DAY = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const pad = (n: number) => String(n).padStart(2, '0');
const cityOf = (clinic: LocationId) => LOCATIONS.find((l) => l.id === clinic)?.city ?? '';

/** "van Dijk" → tussenvoegsel "van", achternaam "Dijk". */
function surname(last: string): { tussen: string; achter: string } {
  const m = /^((?:van der|van den|van de|van|de|ter|te|den|der)\s)(.+)$/i.exec(last);
  return m ? { tussen: m[1].trim(), achter: m[2] } : { tussen: '', achter: last };
}

/** The values for the tokens: the client's own name and, when there is one, the appointment's day, time and place. */
export function mailValues(
  client: PracticeClient,
  link: string,
  appt?: { start: Date; treatment: Treatment; specialist: string; clinic: LocationId },
): Partial<Record<Token, string>> {
  const { tussen, achter } = surname(client.last);
  return {
    voornaam: client.first,
    voorletters: client.first ? `${client.first[0]}.` : '',
    tussenvoegsel: tussen,
    achternaam: achter,
    ...(link ? { link } : {}),
    ...(appt
      ? {
          datum: NL_DAY.format(appt.start),
          tijd: `${pad(appt.start.getHours())}:${pad(appt.start.getMinutes())}`,
          behandeling: appt.treatment.name.nl,
          locatie: cityOf(appt.clinic),
          specialist: appt.specialist,
        }
      : {}),
  };
}

/** A token without a value (a link while the business has no booking page) is left out of a mail that goes out. */
const TOKEN_LEFT = new RegExp(`\\{(${TOKENS.join('|')})\\}`, 'g');
const filled = (text: string, values: Partial<Record<Token, string>>) => fill(text, values).replace(TOKEN_LEFT, '');

/** A text ready to mail: the team's version of the template with the client's details filled in. */
export function mailFrom(id: TemplateId, edits: TemplateEdits | undefined, zaak: string, values: Partial<Record<Token, string>>) {
  const tpl = templateOf(id, edits, zaak);
  return { subject: filled(tpl.subject, values).trim(), body: filled(tpl.body, values).trim() };
}

/**
 * The business's name, for the texts' signature, and the address {link} stands for: the booking page set in Online
 * boeken, else the business's own website; empty while neither is known.
 */
export function useBusinessMail(): { zaak: string; link: string } {
  // Pure only: Huidly takes the name and website from the business signed in to its program. Pure's admin is Pure
  // Clinics' own, so the name is the one in Kliniek's business details (the piece settings.business) and {link} the
  // booking page set in Online boeken.
  const details = useSharedValue<BusinessDetails>('settings.business');
  const portal = useSharedValue<{ bookingUrl?: string }>(PORTAL_KEY);
  return { zaak: details?.name?.trim() || seedBusiness().name, link: webAddress(portal?.bookingUrl || '') };
}

/* ---------- Who gets mail ---------- */

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** An address Huidly will mail: well formed (as api/src/functions/clientmail.js checks) and not a built-in example one. */
export const realAddress = (email: string) => EMAIL.test(email.trim()) && !isExampleAddress(email);

type Edits = Record<string, Partial<PracticeClient>>;

/**
 * The client file behind a name in the diary, as the register knows her now: a client added by hand, else the file the
 * diary's name stands for, with the changes made in Cliënten (a real e-mail address, her choices). Null once she was
 * removed from the register. Works on every page, also outside Kliniek, from the pieces kept at Huidly.
 */
export function useClientOf(today: Date) {
  const added = useSharedValue<PracticeClient[]>('clients');
  const edits = useSharedValue<Edits>('clients:edits');
  const removed = useSharedValue<string[]>('clients:removed');
  const withEdits = useCallback(
    (c: PracticeClient | undefined): PracticeClient | null => {
      if (!c || removed?.includes(c.id)) return null;
      return edits?.[c.id] ? { ...c, ...edits[c.id] } : c;
    },
    [edits, removed],
  );
  const ofName = useCallback(
    (short: string, clinic: LocationId) => withEdits(added?.find((c) => c.short === short) ?? clientFor(short, clinic, today)),
    [added, today, withEdits],
  );
  const byId = useCallback((id: string | undefined) => (id ? withEdits(added?.find((c) => c.id === id) ?? clientById(id, today)) : null), [added, today, withEdits]);
  return { ofName, byId };
}

/* ---------- Reminders ---------- */

/** Whether reminders go by e-mail, and how long before the appointment. SMS and WhatsApp have no link yet. */
export type ReminderSettings = { email: boolean; hours: 24 | 48 };
export const REMINDERS_KEY = 'messages.reminders';
export const SEED_REMINDERS: ReminderSettings = { email: true, hours: 24 };

/** The appointments a reminder really went out for, with when and to which address; kept two weeks. */
export type Reminded = Record<string, { at: Date; to: string }>;
export const REMINDED_KEY = 'messages.reminded';

export function markReminded(all: Reminded, apptId: string, to: string, now: Date): Reminded {
  const keep = now.getTime() - 14 * 86400000;
  const next: Reminded = {};
  for (const [id, r] of Object.entries(all)) if (new Date(r.at).getTime() > keep) next[id] = r;
  next[apptId] = { at: now, to };
  return next;
}

/* ---------- Aftercare ---------- */

/** Weeks to the next session of a series, for the aftercare mail's last line. */
export const NEXT_WEEKS: Partial<Record<TreatmentId, number>> = {
  laser: 5,
  epilation: 4,
  acne: 3,
  couperose: 5,
  pigment: 4,
  skinpen: 5,
  sylfirm: 4,
  tattoo: 10,
  xlhair: 2,
  ipl: 4,
  peel: 3,
  deepclean: 4,
  tixel: 6,
  prx: 3,
};

const TIP = {
  calm: 'Laat je huid vandaag met rust: geen make-up, scrub of sauna.',
  spf: 'Smeer elke ochtend SPF 30 of hoger, ook als het bewolkt is.',
  call: 'Zie je iets wat je niet vertrouwt? Bel ons gerust.',
  brows: 'Maak je wenkbrauwen de eerste 24 uur niet nat en vermijd make-up op de huid eromheen.',
  nails: 'Draag bij schoonmaken handschoenen en smeer dagelijks nagelriemolie.',
  intake: 'Neem rustig de tijd om het behandelplan door te lezen dat je meekreeg.',
};

/**
 * A personal aftercare e-mail, put together from the treatment's aftercare advice (the same texts as the member app),
 * the product the specialist would suggest and the next step in the series. A fixed recipe, no language model: the
 * specialist reads it, changes what she wants and sends it.
 */
export function aftercareMail(
  appt: { treatment: Treatment; specialist: string },
  first: string,
  length: 'short' | 'full',
  zaak: string,
): { subject: string; body: string } {
  const id = appt.treatment.id;
  const name = appt.treatment.name.nl;
  const advice = treatmentInfo(id)?.aftercare?.map((a) => a.nl);
  const fallback = id === 'brows' ? [TIP.brows, TIP.call] : id === 'nails' ? [TIP.nails] : id === 'consult' ? [TIP.intake] : [TIP.calm, TIP.spf];
  let tips = advice?.length ? advice : fallback;
  if (length === 'short') tips = tips.slice(0, 2);
  else if (appt.treatment.category !== 'beauty') tips = [...tips, TIP.call];

  const lines = [
    `Beste ${first},`,
    '',
    length === 'full'
      ? `Wat fijn dat je vandaag bij ${appt.specialist} was voor je ${name}. Hieronder lees je hoe je je huid de komende dagen het best verzorgt.`
      : 'Bedankt voor je bezoek vandaag. De belangrijkste tips voor de komende dagen:',
    '',
    'Zo verzorg je je huid:',
    ...tips.map((tip) => `• ${tip}`),
  ];
  const product = productsAfter(id)[0];
  if (product && length === 'full') {
    const productName = product.brand ? `${product.brand} ${product.name.nl}` : product.name.nl;
    lines.push('', `Als nazorg raadt ${appt.specialist} ${productName} aan; je vindt het in de webshop en aan de balie.`);
  }
  const weeks = NEXT_WEEKS[id];
  if (id === 'consult') lines.push('', 'Wil je starten met het plan dat we bespraken? Antwoord op deze mail, dan plannen we je eerste behandeling.');
  else if (weeks) lines.push('', `Je volgende behandeling is over ongeveer ${weeks} weken. Antwoord op deze mail, dan plannen we hem alvast.`);
  lines.push('', 'Hartelijke groet,', zaak ? `${appt.specialist} en team ${zaak}` : appt.specialist);
  return { subject: `Nazorg na je ${name}`, body: lines.join('\n') };
}

/* ---------- Notepad ---------- */

export type Note = { id: string; author: StaffId; at: Date; text: string; pinned: boolean };
export const NOTES_KEY = 'messages.notes';
