import {
  addDays,
  dateKey,
  LOCATIONS,
  SPECIALISTS,
  startOfDay,
  treatmentById,
  type LocationId,
  type Specialist,
  type SpecialistId,
  type Treatment,
  type TreatmentCategory,
  type TreatmentId,
} from '@pure-clinics/shared';

import type { MessageKey } from '../../i18n';
import { clinicDay, ROOMS, type Appt } from '../../data/clinics';
import { COURSE_PLAN } from '../../data/courses';
import { between, CLIENT_FIRST, CLIENT_INITIALS, pick, rng, type Rng } from '../../data/random';
import { claimCodeNow, uuid4 } from './codes';

// The practice world of Pure Praktijk. Treatments, prices, locations, hours and the team come from @pure-clinics/shared;
// everything about clients (names, birthdates, BSNs, policies, addresses) is invented. BSNs are 9999x test numbers that
// pass the eleven-test and phone numbers start with 06 0000, so none of them can be real. The AGB codes of the practice
// and of Loubna are Pure's own, from the public Vektis AGB register; the clinic keeps them (and the others') in Huidly.

/* ---------- Team ---------- */

export type StaffId = SpecialistId | 'husna';
export type StaffRole = Specialist['role'] | 'reception';

export type Staff = {
  id: StaffId;
  name: string;
  role: StaffRole;
  locationId: LocationId;
  /** Three letters, as on the agenda and in reports. */
  code: string;
  /** Her AGB code from the Vektis register (eight digits); empty until the clinic enters it in Team & rechten. */
  agb: string;
  /** Her name as it goes on an insurer's invoice: initial and surname ("L. El Kandoussi"); empty when not known. */
  invoiceName: string;
  email: string;
  /** Working days, as Date#getDay() values. */
  days: number[];
  categories: TreatmentCategory[];
  /** Whether the portrait in public/team/<id>.webp exists; Loubna has none. */
  photo: boolean;
};

const fromSpecialist = (s: Specialist, codes: { agb: string; invoiceName: string }): Staff => ({
  id: s.id,
  name: s.name,
  role: s.role,
  locationId: s.locationId,
  code: s.name.slice(0, 3).toUpperCase(),
  ...codes,
  email: `${s.id}@pureclinics.nl`,
  days: s.days,
  categories: s.categories,
  photo: s.id !== 'loubna',
});

/** What the public AGB register shows of Pure's team; the others' codes still have to come from the clinic. */
const AGB: Record<SpecialistId, { agb: string; invoiceName: string }> = {
  loubna: { agb: '90119055', invoiceName: 'L. El Kandoussi' },
  margot: { agb: '', invoiceName: '' },
  maud: { agb: '', invoiceName: '' },
  hawin: { agb: '', invoiceName: '' },
  nadila: { agb: '', invoiceName: '' },
  sam: { agb: '', invoiceName: '' },
};

/** Pure's own team, plus Husna at the front desk in Nijmegen. */
export const STAFF: Staff[] = [
  ...SPECIALISTS.map((s) => fromSpecialist(s, AGB[s.id])),
  {
    id: 'husna',
    name: 'Husna',
    role: 'reception',
    locationId: 'nijmegen',
    code: 'HUS',
    agb: '',
    invoiceName: '',
    email: 'husna@pureclinics.nl',
    days: [1, 2, 3, 4, 5],
    categories: [],
    photo: true,
  },
];

export const staffById = (id: StaffId) => STAFF.find((s) => s.id === id) ?? STAFF[0];

/** The role in words: huidtherapeut, beautyspecialist or receptie. */
export const roleKey = (role: StaffRole): MessageKey => (role === 'reception' ? 'role.reception' : `role.${role}`);

/** Portrait of a team member, served from public/team/. */
export const portrait = (id: StaffId) => `${import.meta.env.BASE_URL}team/${id}.webp`;

/* ---------- Locations and agendas ---------- */

/**
 * Pure's own name and practice AGB code (public Vektis register; on Pure's invoices); the KvK number and IBAN are
 * placeholders to be replaced in Instellingen before the first real invoice.
 */
export const PRACTICE = {
  name: 'Pure Clinics',
  agb: '90062464',
  kvk: '00000000',
  iban: 'NL00 TEST 0123 4567 89',
};

/**
 * A location's own AGB code, when it has one: most practices declare under the practice code (Vektis). Pure's locations
 * have none of their own in the register, so both are empty; Blanche Beauty Studio is a room inside Nijmegen.
 */
export const LOCATION_AGB: Record<LocationId, string> = { nijmegen: '', uden: '' };

export type Agenda = { id: SpecialistId; locationId: LocationId; index: number; staff: Staff; beauty: boolean };

/** One agenda per treatment room, the same rooms as the overview's diary: four in Nijmegen, two in Uden. */
export const AGENDAS: Agenda[] = LOCATIONS.flatMap((l) =>
  ROOMS[l.id].map((s, index) => ({ id: s.id, locationId: l.id, index, staff: staffById(s.id), beauty: s.role === 'beauty' })),
);

export const cityOf = (id: LocationId) => LOCATIONS.find((l) => l.id === id)?.city ?? '';

/* ---------- Insurers ---------- */

export type InsurerId = 'zk' | 'cz' | 'vgz' | 'menzis' | 'dsw' | 'onvz';
/** `legal` is the name in the Vektis UZOVI register, as it goes on a zorgnota after the UZOVI number. */
export type Insurer = { id: InsurerId; name: string; uzovi: string; legal: string; contracted: boolean };

/**
 * Dutch health insurers with their UZOVI numbers and names from the Vektis UZOVI register (downloaded 1 December 2026);
 * ONVZ's 3343 ends on 1 January 2027. "contracted" decides between a Vecozo claim and a restitutienota.
 */
export const INSURERS: Insurer[] = [
  { id: 'zk', name: 'Zilveren Kruis', uzovi: '3311', legal: 'Zilveren Kruis Zorgverzekeringen N.V.', contracted: true },
  { id: 'cz', name: 'CZ', uzovi: '7119', legal: 'CZ Zorgverzekeringen N.V.', contracted: true },
  { id: 'vgz', name: 'VGZ', uzovi: '7095', legal: 'VGZ Zorgverzekeraar N.V.', contracted: true },
  { id: 'menzis', name: 'Menzis', uzovi: '3332', legal: 'Menzis Zorgverzekeraar N.V.', contracted: true },
  { id: 'dsw', name: 'DSW', uzovi: '7029', legal: 'OWM DSW Zorgverzekeraar U.A.', contracted: false },
  { id: 'onvz', name: 'ONVZ', uzovi: '3343', legal: 'ONVZ Ziektekostenverzekeraar', contracted: false },
];

export const insurerById = (id: InsurerId) => INSURERS.find((i) => i.id === id) ?? INSURERS[0];

/* ---------- Conditions and coding ---------- */

export type ConditionId = 'acne' | 'couperose' | 'hirsutism' | 'pigment' | 'scars' | 'tattoo' | 'aging' | 'hairloss' | 'camouflage' | 'beauty';

export type Condition = {
  id: ConditionId;
  label: MessageKey;
  /** The treatments given for it, the first one the usual. */
  treatments: TreatmentId[];
  /** Insured care under the supplementary policy: claimed through Vecozo or on a restitutienota, at 0% VAT. */
  insured: boolean;
  /**
   * The usual DCSPH diagnosis (Vektis list 005): 1199 "aangezicht overige huidaandoeningen" for the face; empty where
   * it depends on the place on the body. Each episode keeps its own.
   */
  diagnosis: string;
};

export const CONDITIONS: Condition[] = [
  { id: 'acne', label: 'pk.cond.acne', treatments: ['acne', 'deepclean', 'peel', 'ipl'], insured: true, diagnosis: '1199' },
  { id: 'couperose', label: 'pk.cond.couperose', treatments: ['couperose', 'legveins', 'ipl'], insured: true, diagnosis: '1199' },
  { id: 'hirsutism', label: 'pk.cond.hirsutism', treatments: ['laser', 'epilation'], insured: true, diagnosis: '1199' },
  { id: 'pigment', label: 'pk.cond.pigment', treatments: ['pigment', 'ipl', 'tca'], insured: false, diagnosis: '' },
  { id: 'scars', label: 'pk.cond.scars', treatments: ['skinpen', 'sylfirm', 'tixel', 'pdrn'], insured: false, diagnosis: '' },
  { id: 'tattoo', label: 'pk.cond.tattoo', treatments: ['tattoo'], insured: false, diagnosis: '' },
  { id: 'aging', label: 'pk.cond.aging', treatments: ['tixel', 'skinbooster', 'exosomes', 'prx', 'facial', 'eyes'], insured: false, diagnosis: '' },
  { id: 'hairloss', label: 'pk.cond.hairloss', treatments: ['xlhair'], insured: false, diagnosis: '' },
  { id: 'camouflage', label: 'pk.cond.camouflage', treatments: ['camouflage'], insured: true, diagnosis: '' },
  { id: 'beauty', label: 'pk.cond.beauty', treatments: ['brows', 'nails'], insured: false, diagnosis: '' },
];

export const conditionById = (id: ConditionId) => CONDITIONS.find((c) => c.id === id) ?? CONDITIONS[0];

/** The condition a treatment usually belongs to. */
export function conditionOf(treatment: TreatmentId): Condition {
  return CONDITIONS.find((c) => c.treatments[0] === treatment) ?? CONDITIONS.find((c) => c.treatments.includes(treatment)) ?? CONDITIONS[6];
}

/**
 * Master data per treatment that the shared catalogue does not have: abbreviation, VAT, ledger account, and the
 * insurer's code as the clinic keeps it (Instellingen › Codes voor de verzekeraar, data/codes.ts): prestatiecodelijst,
 * prestatiecode, its official description and the aanspraakcode; all empty when the treatment has no code.
 */
export type TreatmentCodes = { abbr: string; vat: 0 | 21; ledger: string; list: string; prestatie: string; text: string; aanspraak: string; intake: boolean };

const ABBR: Record<TreatmentId, string> = {
  consult: 'INT',
  laser: 'LAS',
  epilation: 'EPI',
  tattoo: 'TAT',
  acne: 'ACN',
  couperose: 'COU',
  pigment: 'PIG',
  legveins: 'BEN',
  eyes: 'OOG',
  skinpen: 'SKP',
  tixel: 'TIX',
  sylfirm: 'SYL',
  skinbooster: 'SKB',
  exosomes: 'EXO',
  pdrn: 'PDR',
  tca: 'TCA',
  deepclean: 'DRE',
  xlhair: 'XLH',
  camouflage: 'CAM',
  ipl: 'IPL',
  massage: 'MAS',
  prx: 'PRX',
  facial: 'FAC',
  peel: 'PEE',
  brows: 'BRW',
  nails: 'NAG',
};

/**
 * Medical treatments (pureclinics.nl/tarieven marks them) and the intake are exempt from VAT; the rest 21%. The insurer's
 * code is the one stored at Huidly ("settings.claimCodes"), or the unchecked suggestion; empty when there is none.
 */
export function codesOf(t: Treatment): TreatmentCodes {
  const insured = Boolean(t.insurable);
  const code = claimCodeNow(t.id);
  return {
    abbr: ABBR[t.id],
    vat: insured || t.id === 'consult' ? 0 : 21,
    ledger: t.category === 'beauty' ? '8030' : insured ? '8010' : '8020',
    list: code?.list ?? '',
    prestatie: code?.code ?? '',
    text: code?.text ?? '',
    aanspraak: code?.aanspraak ?? '',
    intake: t.id === 'consult',
  };
}

/* ---------- Equipment ---------- */

export type EquipmentId = 'diode-nm' | 'diode-ud' | 'ndyag' | 'ipl-nm' | 'ipl-ud' | 'skinpen' | 'tixel' | 'sylfirm' | 'epi-nm' | 'epi-ud';

export type Equipment = { id: EquipmentId; name: string; locationId: LocationId; treatments: TreatmentId[]; serial: string; service: string };

/** Machines are proper names and stay untranslated; serial numbers and service dates are demo values. */
export const EQUIPMENT: Equipment[] = [
  { id: 'diode-nm', name: 'Diodelaser 1', locationId: 'nijmegen', treatments: ['laser'], serial: 'DL-2291', service: '2027-02-10' },
  { id: 'ndyag', name: 'Nd:YAG', locationId: 'nijmegen', treatments: ['couperose', 'legveins', 'tattoo', 'pigment'], serial: 'ND-0817', service: '2027-01-14' },
  { id: 'ipl-nm', name: 'IPL 1', locationId: 'nijmegen', treatments: ['ipl', 'pigment', 'acne'], serial: 'IP-3320', service: '2026-12-02' },
  { id: 'skinpen', name: 'SkinPen', locationId: 'nijmegen', treatments: ['skinpen', 'prx', 'exosomes', 'pdrn'], serial: 'SP-1185', service: '2027-03-21' },
  { id: 'tixel', name: 'Tixel', locationId: 'nijmegen', treatments: ['tixel', 'eyes'], serial: 'TX-0442', service: '2027-04-08' },
  { id: 'sylfirm', name: 'Sylfirm X', locationId: 'nijmegen', treatments: ['sylfirm'], serial: 'SX-0093', service: '2027-05-30' },
  { id: 'epi-nm', name: 'Epilatie 1', locationId: 'nijmegen', treatments: ['epilation'], serial: 'EP-7710', service: '2027-01-30' },
  { id: 'diode-ud', name: 'Diodelaser 2', locationId: 'uden', treatments: ['laser'], serial: 'DL-2307', service: '2027-02-17' },
  { id: 'ipl-ud', name: 'IPL 2', locationId: 'uden', treatments: ['ipl', 'pigment', 'acne'], serial: 'IP-3341', service: '2026-12-09' },
  { id: 'epi-ud', name: 'Epilatie 2', locationId: 'uden', treatments: ['epilation'], serial: 'EP-7724', service: '2027-02-05' },
];

/** The machines at a location that can give a treatment; empty when it needs none. */
export const equipmentFor = (treatment: TreatmentId, locationId: LocationId) =>
  EQUIPMENT.filter((e) => e.locationId === locationId && e.treatments.includes(treatment));

/* ---------- Clients ---------- */

export type CameVia = 'google' | 'instagram' | 'friend' | 'gp' | 'website' | 'directory' | 'app';
export const CAME_VIA: CameVia[] = ['google', 'instagram', 'friend', 'gp', 'website', 'directory', 'app'];

/** The HMH steps of methodical working, from screening to closing. */
export const HMH_STEPS = ['screening', 'intake', 'onderzoek', 'analyse', 'plan', 'behandeling', 'evaluatie', 'afsluiting'] as const;
export type HmhStep = (typeof HMH_STEPS)[number];

export type Episode = {
  id: string;
  condition: ConditionId;
  treatment: TreatmentId;
  practitioner: SpecialistId;
  billing: 'client' | 'insurer';
  /** Zorgtrajectnummer, made when the episode is opened. */
  zt: string;
  start: Date;
  /** Own price and duration when they differ from the treatment's. */
  price: number | null;
  minutes: number | null;
  sessions: { done: number; total: number };
  step: HmhStep;
  closed: boolean;
};

export type PracticeClient = {
  id: string;
  /** "Emma B.", as the agenda shows her. */
  short: string;
  first: string;
  last: string;
  birth: Date;
  email: string;
  phone: string;
  bsn: string;
  insurer: InsurerId;
  policy: string;
  street: string;
  postcode: string;
  city: string;
  locationId: LocationId;
  since: Date;
  cameVia: CameVia;
  flags: { newsletter: boolean; sms: boolean; email: boolean; share: boolean };
  member: boolean;
  /** Allergies the file warns about, as words in the language files (pk.dossier.allergy.<id>). */
  allergies: ('latex' | 'lidocaine' | 'plaster' | 'nuts')[];
  episodes: Episode[];
  /**
   * What her supplementary policy pays for huidtherapie per calendar year, as she tells it (sessions and/or euros);
   * absent or null when unknown. Typed in on her card; Huidly has no link with the insurers to look it up.
   */
  cover?: { sessions: number | null; euros: number | null } | null;
};

/** Full surnames behind the initials the agenda shows ("Emma B." is Emma Bakker or Emma Brouwer). */
const SURNAMES: Record<string, string[]> = {
  'B.': ['Bakker', 'Brouwer', 'Bosman'],
  'K.': ['Kok', 'Kuipers', 'Koster'],
  'M.': ['Mulder', 'Meijer', 'Maas'],
  'P.': ['Peters', 'Postma', 'Prins'],
  'E.': ['Evers', 'Ensing'],
  'A.': ['Aksoy', 'Arts', 'Aerts'],
  'V.': ['Visser', 'Verhoeven', 'Vos'],
  'J.': ['Jansen', 'Janssen', 'Jacobs'],
  'D.': ['Dekker', 'Dijkstra'],
  'S.': ['Smit', 'Schouten', 'Sahin'],
  'H.': ['Hendriks', 'Hermans'],
  'W.': ['Willems', 'Wouters'],
  'O.': ['Ouali', 'Oosterhuis'],
  'Y.': ['Yusuf', 'Yalçın'],
  'T.': ['Terlouw', 'Tahiri'],
  'R.': ['Rutten', 'Roelofs'],
  'de V.': ['de Vries', 'de Vos'],
  'van D.': ['van Dijk', 'van Dam'],
  'de J.': ['de Jong', 'de Jager'],
  'van L.': ['van Leeuwen', 'van Loon'],
};

/**
 * More surnames for each initial, so a register of hundreds of clients does not have twenty-seven Aerts in it. The
 * first ones (SURNAMES) stay first: a file's id keeps the surname it had before these were added.
 */
const MORE_SURNAMES: Record<string, string[]> = {
  'B.': ['Bos', 'Blom', 'Beekman', 'Bulut', 'Bennani', 'Biemans', 'Bloemen', 'Bertens', 'Bekkers', 'Baran', 'Boumans'],
  'K.': ['Kramer', 'Klein', 'Kaya', 'Kroes', 'Kersten', 'Koolen', 'Karimi', 'Kemper', 'Klaassen', 'Kolkman', 'Kılıç'],
  'M.': ['Martens', 'Mol', 'Molenaar', 'Messaoudi', 'Manders', 'Meulenbroek', 'Menting', 'Moonen', 'Mertens', 'Mutlu', 'Megens'],
  'P.': ['Pauwels', 'Pijnenburg', 'Peeters', 'Polat', 'Poels', 'Plantinga', 'Ploegmakers', 'Pennings', 'Pinas', 'Pool', 'Pater'],
  'E.': ['Engelen', 'Elzinga', 'El Amrani', 'Erdem', 'Ebbers', 'Egberts', 'Elshout', 'Eskes', 'Eijkelenboom', 'Eggen', 'Esser'],
  'A.': ['Ahmadi', 'Akkermans', 'Albers', 'Arslan', 'Ammerlaan', 'Adriaans', 'Abbink', 'Arends', 'Aydın', 'Ait Taleb', 'Appeldoorn'],
  'V.': ['Verbeek', 'Vermeulen', 'Verheijen', 'Verschuren', 'Vink', 'Vrolijk', 'Valk', 'Verbruggen', 'Voskuilen', 'Vonk', 'Vugts'],
  'J.': ['Jonker', 'Joosten', 'Jaspers', 'Jilani', 'Jeurissen', 'Jorritsma', 'Jongerius', 'Janssens', 'Jellema', 'Jurriëns', 'Jabri'],
  'D.': ['Driessen', 'Dirks', 'Doğan', 'Damen', 'Derks', 'Douma', 'Drost', 'Daems', 'Dibbets', 'Duinkerken', 'Dankers'],
  'S.': ['Simons', 'Sanders', 'Schipper', 'Sluiter', 'Stam', 'Schreurs', 'Sedney', 'Steenbergen', 'Stevens', 'Sterk', 'Swinkels'],
  'H.': ['Huisman', 'Hofman', 'Haddou', 'Hoogland', 'Heijnen', 'Huijbers', 'Hamers', 'Hakvoort', 'Harmsen', 'Heesbeen', 'Hulshof'],
  'W.': ['Wijnen', 'Wolters', 'Westra', 'Wessels', 'Wagemakers', 'Wijers', 'Wilbers', 'Wauters', 'Weerts', 'Wiegman', 'Wennekes'],
  'O.': ['Oomen', 'Oosterveld', 'Otten', 'Overbeek', 'Öztürk', 'Olthof', 'Oudshoorn', 'Ouwehand', 'Onstenk', 'Oerlemans', 'Oude Groen'],
  'Y.': ['Yıldız', 'Yavuz', 'Yücel', 'Yousfi', 'Yazıcı', 'Yüksel', 'Yaşar', 'Ypma', 'Yntema', 'Yiğit', 'Yeşil'],
  'T.': ['Teunissen', 'Timmermans', 'Tromp', 'Thijssen', 'Tuinstra', 'Tielen', 'Toonen', 'Taş', 'Tilburgs', 'Teeuwen', 'Tjon'],
  'R.': ['Ramaker', 'Roos', 'Reijnders', 'Rietveld', 'Rasenberg', 'Rachidi', 'Romijn', 'Raats', 'Rombouts', 'Rovers', 'Rensen'],
  'de V.': ['de Vaan', 'de Veer', 'de Vet', 'de Vink', 'de Voogd', 'de Vlieger', 'de Valk', 'de Vogel', 'de Vreede', 'de Vroome', 'de Visscher'],
  'van D.': ['van Dongen', 'van Doorn', 'van Dalen', 'van Deursen', 'van Drunen', 'van Duin', 'van Delft', 'van Driel', 'van Dinther', 'van Dommelen', 'van Dooren'],
  'de J.': ['de Jonge', 'de Jongh', 'de Jonghe', 'de Joode', 'de Jode', 'de Jeu', 'de Jongste', 'de Jonckheere', 'de Jaeger'],
  'van L.': ['van Lent', 'van Lier', 'van Laar', 'van Lith', 'van Langen', 'van Lieshout', 'van Loenen', 'van Leest', 'van Lankveld', 'van Lamoen', 'van Lunteren'],
};

const STREETS = ['Lindenlaan', 'Kerkstraat', 'Molenweg', 'Berkenhof', 'Esdoornstraat', 'Wilhelminasingel', 'Parklaan', 'Rozenstraat', 'Beukenlaan', 'Kastanjehof'];
const CITIES: Record<LocationId, { city: string; postcode: number }[]> = {
  nijmegen: [
    { city: 'Nijmegen', postcode: 6521 },
    { city: 'Nijmegen', postcode: 6534 },
    { city: 'Wijchen', postcode: 6602 },
    { city: 'Beuningen', postcode: 6641 },
    { city: 'Malden', postcode: 6581 },
  ],
  uden: [
    { city: 'Uden', postcode: 5401 },
    { city: 'Uden', postcode: 5406 },
    { city: 'Veghel', postcode: 5461 },
    { city: 'Oss', postcode: 5341 },
  ],
};

const ascii = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .toLowerCase()
    .replace(/[^a-z]+/g, '');

/** A BSN for testing: starts with 9999 and passes the eleven-test, so it is valid in form but never issued. */
export function testBsn(r: Rng): string {
  for (;;) {
    const digits = [9, 9, 9, 9, between(r, 0, 9), between(r, 0, 9), between(r, 0, 9), between(r, 0, 9)];
    const sum = digits.reduce((s, d, i) => s + d * (9 - i), 0);
    const last = sum % 11;
    if (last <= 9) return [...digits, last].join('');
  }
}

/** True for a number that passes the BSN eleven-test. */
export function elevenTest(bsn: string): boolean {
  if (!/^\d{9}$/.test(bsn)) return false;
  const d = bsn.split('').map(Number);
  return (d.slice(0, 8).reduce((s, n, i) => s + n * (9 - i), 0) - d[8]) % 11 === 0;
}

/** Where a name the agenda shows ("Emma B.") stands among all of them, so its phone number and BSN are its own. */
function slotOf(short: string): number | null {
  const [first, ...rest] = short.split(' ');
  const i = CLIENT_FIRST.indexOf(first);
  const j = CLIENT_INITIALS.indexOf(rest.join(' '));
  return i < 0 || j < 0 ? null : i * CLIENT_INITIALS.length + j;
}

/** A made-up mobile number (06 0000 …, never issued) that no other client has; `random` for names outside the list. */
function uniquePhone(short: string, random: number): string {
  const slot = slotOf(short);
  return `06 0000 ${slot === null ? random : 1000 + ((slot * 7919 + 4321) % 9000)}`;
}

/** Every test BSN of the form 9999xxxxc that passes the eleven-test, in order. */
let TEST_BSNS: string[] | null = null;
/** A test BSN that no other client has; `random` for names outside the list. */
function uniqueBsn(short: string, random: string): string {
  const slot = slotOf(short);
  if (slot === null) return random;
  if (!TEST_BSNS) {
    TEST_BSNS = [];
    for (let n = 0; n < 10000; n++) {
      const digits = [9, 9, 9, 9, ...String(n).padStart(4, '0').split('').map(Number)];
      const check = digits.reduce((s, d, i) => s + d * (9 - i), 0) % 11;
      if (check <= 9) TEST_BSNS.push([...digits, check].join(''));
    }
  }
  return TEST_BSNS[(slot * 7919 + 1234) % TEST_BSNS.length];
}

const cache = new Map<string, PracticeClient>();

/** A client file from the name the agenda shows: the same file for the same name, on every load. */
export function clientFor(short: string, locationId: LocationId = 'nijmegen', today = startOfDay(new Date())): PracticeClient {
  const known = cache.get(short);
  if (known) return known;
  const r = rng(`pk-client-${short}`);
  const [first, ...rest] = short.split(' ');
  const initial = rest.join(' ');
  // One roll picks the surname from the whole list, and the surname the file's id was made with from the first ones.
  const roll = r();
  const was = SURNAMES[initial] ?? [initial.replace('.', '')];
  const names = [...was, ...(MORE_SURNAMES[initial] ?? [])];
  const last = names[Math.floor(roll * names.length)];
  const idLast = was[Math.floor(roll * was.length)];
  const place = pick(r, CITIES[locationId]);
  const age = between(r, 19, 61);
  const birth = new Date(today.getFullYear() - age, between(r, 0, 11), between(r, 1, 28));
  const since = addDays(today, -between(r, 20, 1600));
  const insurer = pick(r, INSURERS).id;
  const allergies: PracticeClient['allergies'] = r() < 0.12 ? [pick(r, ['latex', 'lidocaine', 'plaster', 'nuts'] as const)] : [];

  const count = r() < 0.55 ? 1 : r() < 0.85 ? 2 : 3;
  const usual = pick(
    r,
    SPECIALISTS.filter((s) => s.locationId === locationId),
  );
  const episodes: Episode[] = [];
  const seen = new Set<ConditionId>();
  for (let i = 0; i < count; i++) {
    const options = CONDITIONS.filter((c) => !seen.has(c.id) && (usual.role === 'beauty' ? c.id === 'beauty' : c.id !== 'beauty'));
    if (!options.length) break;
    const condition = i === 0 && usual.role !== 'beauty' ? pick(r, options.filter((c) => c.id !== 'beauty')) : pick(r, options);
    seen.add(condition.id);
    const treatment = condition.treatments[0];
    const plan = COURSE_PLAN[treatment] ?? { sessions: 1, weeks: 4 };
    const total = plan.sessions;
    const closed = i > 0 && r() < 0.5;
    const done = closed ? total : between(r, 0, Math.max(0, total - 1));
    const start = addDays(since, i * between(r, 30, 200));
    const insured = condition.insured && r() < 0.7;
    // The roll that once made a "ZT-…" number still happens, so everything drawn after it stays the same.
    const ztSeed = between(r, 1000, 99999);
    episodes.push({
      id: `${short}-${condition.id}`,
      condition: condition.id,
      treatment,
      practitioner: usual.categories.includes(treatmentById(treatment).category) ? usual.id : (SPECIALISTS.find((s) => s.locationId === locationId && s.categories.includes(treatmentById(treatment).category))?.id ?? usual.id),
      billing: insured ? 'insurer' : 'client',
      zt: uuid4(rng(`zt-${short}-${condition.id}-${ztSeed}`)),
      start,
      price: r() < 0.15 ? treatmentById(treatment).priceFrom - 5 : null,
      minutes: r() < 0.15 ? treatmentById(treatment).minutes + 15 : null,
      sessions: { done, total },
      step: closed ? 'afsluiting' : done === 0 ? pick(r, ['intake', 'onderzoek', 'analyse', 'plan'] as const) : done >= total - 1 ? 'evaluatie' : 'behandeling',
      closed,
    });
  }

  const client: PracticeClient = {
    id: ascii(`${first}-${idLast}`) + '-' + seedSuffix(short),
    short,
    first,
    last,
    birth,
    email: `${ascii(first)}.${ascii(last)}@example.com`,
    phone: uniquePhone(short, between(r, 1000, 9999)),
    bsn: uniqueBsn(short, testBsn(r)),
    insurer,
    policy: `T${between(r, 10000000, 99999999)}`,
    street: `${pick(r, STREETS)} ${between(r, 1, 140)}`,
    postcode: `${place.postcode} ${String.fromCharCode(65 + between(r, 0, 25))}${String.fromCharCode(65 + between(r, 0, 25))}`,
    city: place.city,
    locationId,
    since,
    cameVia: pick(r, CAME_VIA),
    flags: { newsletter: r() < 0.62, sms: r() < 0.7, email: r() < 0.9, share: r() < 0.4 },
    member: r() < 0.3,
    allergies,
    episodes,
  };
  cache.set(short, client);
  return client;
}

const seedSuffix = (text: string) => (rng(`id-${text}`)() * 1e6).toFixed(0).padStart(6, '0');

/** The agenda of a day: the same appointments as the overview's diary. */
export const agendaDay = (day: Date): Appt[] => clinicDay(day);

/**
 * Everyone who had or has an appointment from three weeks back to two weeks ahead, as client files, sorted by surname.
 * The agenda and the files therefore always match.
 */
export function practiceClients(today: Date): PracticeClient[] {
  const day = startOfDay(today);
  const key = dateKey(day);
  if (listCache?.key === key) return listCache.list;
  const seen = new Map<string, PracticeClient>();
  for (let offset = -21; offset <= 14; offset++) {
    for (const a of clinicDay(addDays(day, offset))) {
      if (!seen.has(a.client)) seen.set(a.client, clientFor(a.client, a.clinic, day));
    }
  }
  const list = [...seen.values()].sort((a, b) => a.last.localeCompare(b.last, 'nl') || a.first.localeCompare(b.first, 'nl'));
  listCache = { key, list };
  return list;
}
let listCache: { key: string; list: PracticeClient[] } | null = null;

export const clientById = (id: string, today: Date) => practiceClients(today).find((c) => c.id === id);

/** The age in whole years on a day. */
export function ageOn(birth: Date, day: Date): number {
  let age = day.getFullYear() - birth.getFullYear();
  if (day.getMonth() < birth.getMonth() || (day.getMonth() === birth.getMonth() && day.getDate() < birth.getDate())) age--;
  return age;
}

/** dd-mm-jjjj, the way Dutch forms write a birthdate; the same in every language. */
export const dmy = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`;
