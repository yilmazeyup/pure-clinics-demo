import type { TreatmentId } from '@pure-clinics/shared';

import { sharedGet } from '../../data/sharedStore';
import type { Rng } from '../../data/random';

// The codes an insurer needs on a huidtherapie invoice, as Vektis and the Kwaliteitsregister Paramedici publish them
// (checked 1 December 2026; sources in the comments). Nothing here is made up: the lists are copied from Vektis, the
// suggestions name a code from those lists for a treatment and stay marked "controleer met je verzekeraar" until the
// clinic confirms them. The clinic's own choices are kept at Huidly as the piece "settings.claimCodes".

/* ---------- Vektis prestatiecodelijsten ---------- */

/** 075 is huidtherapie (aanvullende verzekering); 073 holds oedeem- and littekentherapie done by a huidtherapeut. */
export type CodeList = '075' | '073';
export const CODE_LISTS: CodeList[] = ['075', '073'];

/**
 * Vektis "075 - Prestatiecodelijst Huidtherapie", valid from 01-01-2025 (last update 23-12-2024, 54 values; 7353 has
 * expired and is left out). https://www.vektis.nl/tog/prestatiecodelijsten
 */
export const PCL075: [string, string][] = [
  ['7000', 'Huidtherapie'],
  ['7006', 'Epilatie laser/IPL (overbeharing in het gelaat)'],
  ['7008', 'Elektrische epilatie'],
  ['7014', 'Dermatografie'],
  ['7016', 'Huidoneffenheden'],
  ['7018', 'Verwijderen tatoeage'],
  ['7020', 'Iontoforese'],
  ['7022', 'Wondzorg'],
  ['7024', 'Behandeling dermale vaatafwijkingen'],
  ['7109', 'Screening bij directe toegang huidbehandelingen (ontharing, acnebehandeling en camouflagetherapie)'],
  ['7110', 'Intake en onderzoek na screening bij directe toegang huidbehandelingen (ontharing, acnebehandeling en camouflagetherapie)'],
  ['7111', 'Intake en onderzoek na verwijzing huidbehandelingen (ontharing, acnebehandeling en camouflagetherapie)'],
  ['7301', 'Huidtherapie met toeslag voor behandeling aan huis'],
  ['7302', 'Huidtherapie met toeslag voor behandeling in een instelling'],
  ['7313', 'Overbeharing gelaat met toeslag voor behandeling aan huis'],
  ['7314', 'Overbeharing gelaat met toeslag voor behandeling in een instelling'],
  ['7317', 'Elektrische epilatie met toeslag voor behandeling aan huis'],
  ['7318', 'Elektrische epilatie met toeslag voor behandeling in een instelling'],
  ['7321', 'Acnetherapie met toeslag voor behandeling aan huis'],
  ['7322', 'Acnetherapie met toeslag voor behandeling in een instelling'],
  ['7325', 'Camouflagetherapie met toeslag voor behandeling aan huis'],
  ['7326', 'Camouflagetherapie met toeslag voor behandeling in een instelling'],
  ['7329', 'Dermatografie met toeslag voor behandeling aan huis'],
  ['7330', 'Dermatografie met toeslag voor behandeling in een instelling'],
  ['7333', 'Huidoneffenheden met toeslag voor behandeling aan huis'],
  ['7334', 'Huidoneffenheden met toeslag voor behandeling in een instelling'],
  ['7337', 'Verwijderen tatoeage met toeslag voor behandeling aan huis'],
  ['7338', 'Verwijderen tatoeage met toeslag voor behandeling in een instelling'],
  ['7341', 'Iontoforese met toeslag voor behandeling aan huis'],
  ['7342', 'Iontoforese met toeslag voor behandeling in een instelling'],
  ['7345', 'Wondzorg met toeslag voor behandeling aan huis'],
  ['7346', 'Wondzorg met toeslag voor behandeling in een instelling'],
  ['7349', 'Behandeling dermale vaatafwijkingen met toeslag voor behandeling aan huis'],
  ['7350', 'Behandeling dermale vaatafwijkingen met toeslag voor behandeling in een instelling'],
  ['7354', 'Epilatie in het gelaat bij transgender, met toeslag uitbehandeling'],
  ['7355', 'Epilatie in het gelaat bij transgender, met instellingstoeslag'],
  ['7356', 'Camouflagetherapie met behulp van laser'],
  ['7357', 'Camouflagetherapie met behulp van camouflageproducten'],
  ['7358', 'Acnetherapie met behulp van laser'],
  ['7359', 'Acnetherapie met behulp van Acne producten'],
  ['7360', 'Sinus pilonidalis behandeling met behulp van laser'],
  ['7361', 'Hidradenitis Suppurativa behandeling met behulp van laser'],
  ['7362', 'Permanente make up alopecia'],
  ['7363', 'Huidzorg zonder medische indicatie'],
  ['7364', 'Gebruikte verzorgingsproducten bij huidbehandeling'],
  ['7365', 'Laserbehandelingen in het gelaat bij transgender'],
  ['7366', 'Elektrische epilatie in het gelaat bij transgender'],
  ['7502', 'Telefonische zitting huidtherapie'],
  ['10024', 'Acnetherapie - Zorgprofiel 1'],
  ['10025', 'Acnetherapie - Zorgprofiel 2'],
  ['10026', 'Acnetherapie - Zorgprofiel 3'],
  ['10027', 'Acnetherapie - Zorgprofiel 4'],
  ['10043', 'Acnetherapie - Zorgprofiel 0'],
];

/**
 * Oedeem- and littekentherapie by a huidtherapeut: since 01-01-2025 on Vektis list 073 (fysiotherapie), not on 075
 * (Vektis invulinstructie PCL075 uitgave 17, §3.1; list 073 updated 07-04-2026).
 */
export const PCL073_HUID: [string, string][] = [
  ['7002', 'Zitting oedeemtherapie (uitgevoerd door huidtherapeut)'],
  ['7004', 'Zitting littekentherapie (uitgevoerd door huidtherapeut)'],
  ['7100', 'screening bij directe toegang oedeem-/littekentherapie (uitgevoerd door huidtherapeut)'],
  ['7101', 'intake en onderzoek na screening oedeem-/littekentherapie (uitgevoerd door huidtherapeut)'],
  ['7102', 'intake en onderzoek na verwijzing oedeem-/littekentherapie (uitgevoerd door huidtherapeut)'],
  ['7112', 'Screening en intake en onderzoek oedeem-/littekentherapie (uitgevoerd door huidtherapeut)'],
  ['7305', 'Zitting oedeemtherapie met toeslag voor behandeling aan huis (uitgevoerd door huidtherapeut)'],
  ['7306', 'Zitting oedeemtherapie met toeslag voor behandeling in een instelling (uitgevoerd door huidtherapeut)'],
  ['7309', 'Zitting littekentherapie met toeslag voor behandeling aan huis (uitgevoerd door huidtherapeut)'],
  ['7310', 'Zitting littekentherapie met toeslag voor behandeling in een instelling (uitgevoerd door huidtherapeut)'],
];

export const codesOfList = (list: CodeList) => (list === '073' ? PCL073_HUID : PCL075);

/** The official description of a code, or '' when the code is not on the list. */
export const officialText = (list: CodeList, code: string) => codesOfList(list).find(([c]) => c === code)?.[1] ?? '';

/**
 * Aanspraakcode 004-009: list 004 (COD321-VEK1) code 009, "treatments under paramedical care not paid from the basic
 * insurance". Vektis asks for it with every 075 prestatie that carries a DCSPH diagnosis (invulinstructie PCL075 §3.2.2).
 */
export const AANSPRAAK_075 = '004-009';

/* ---------- The clinic's codes per treatment ---------- */

/** The insurer's code of one treatment: list, code, the official description and the aanspraakcode. */
export type ClaimCode = { list: CodeList; code: string; text: string; aanspraak: string; checked: boolean };
/** Per treatment its code; null means "no code" on purpose, so a suggestion does not come back. */
export type ClaimCodes = Partial<Record<TreatmentId, ClaimCode | null>>;
export const CLAIM_CODES_KEY = 'settings.claimCodes';

const suggest = (code: string): ClaimCode => ({ list: '075', code, text: officialText('075', code), aanspraak: AANSPRAAK_075, checked: false });

/**
 * Suggestions from list 075 for the treatments that health insurers may pay (pureclinics.nl/tarieven), not yet checked:
 * acne with products 7359 (the code on Pure's own invoices), electrical epilation 7008, couperose as a dermal vascular
 * disorder 7024, camouflage with products 7357, and laser/IPL epilation of the face 7006 (only paid for overbeharing in
 * het gelaat: the episode's indication decides). Every other treatment has no code: the client pays herself.
 */
export function seedClaimCodes(): ClaimCodes {
  return { acne: suggest('7359'), epilation: suggest('7008'), couperose: suggest('7024'), camouflage: suggest('7357'), laser: suggest('7006') };
}

/** A treatment's code in a set of codes, when it has a real one. */
export function codeIn(codes: ClaimCodes, treatment: TreatmentId): ClaimCode | null {
  const c = codes[treatment];
  return c && /^\d{4,5}$/.test(c.code) ? c : null;
}

/** The codes as they stand at Huidly now (outside React), else the suggestions. */
export const claimCodesNow = (): ClaimCodes => sharedGet<ClaimCodes>(CLAIM_CODES_KEY) ?? seedClaimCodes();
export const claimCodeNow = (treatment: TreatmentId) => codeIn(claimCodesNow(), treatment);

/* ---------- Diagnosis: the DCSPH (Vektis CL0024-ZN), list 005 ---------- */

export const DIAGNOSIS_LIST = '005';

/** Location codes (first two digits), as the Uniforme DCSPH lijst v4.8u9 names them. */
const DCSPH_LOCATION: Record<string, string> = {
  '11': 'aangezicht',
  '13': 'regio cervicalis',
  '19': 'hoofd/hals gecombineerd',
  '49': 'schouder/bovenarm gecombineerd',
  '51': 'onderarmregio',
  '54': 'vingers',
  '59': 'elleboog/onderarm/hand gecombineerd',
  '60': 'bekkenregio',
  '61': 'liesregio',
  '63': 'bovenbeenregio',
  '64': 'bekkenbodemregio',
  '69': 'bekken/bovenbeen gecombineerd',
  '71': 'onderbeenregio',
  '79': 'knie/onderbeen/voet gecombineerd',
};
/** Pathology codes (last two digits) that concern the skin. */
const DCSPH_PATHOLOGY: Record<string, string> = {
  '39': 'status na brandwonden',
  '46': 'lymfevataandoeningen/oedeem',
  '95': 'littekenweefsel',
  '96': 'sclerodermie',
  '97': 'psoriasis',
  '98': 'hyperhydrosis',
  '99': 'overige huidaandoeningen',
};

/** Four digits: two for the place on the body, two for the condition. */
export const diagnosisOk = (code: string) => /^\d{4}$/.test(code.trim());

/** "aangezicht overige huidaandoeningen" for 1199; '' when the parts are not in the table above. */
export function diagnosisText(code: string): string {
  const c = code.trim();
  if (!diagnosisOk(c)) return '';
  const where = DCSPH_LOCATION[c.slice(0, 2)];
  const what = DCSPH_PATHOLOGY[c.slice(2)];
  return where && what ? `${where} ${what}` : '';
}

/**
 * The diagnosis codes of the demo before 1 December 2026: made up, never a real DCSPH code. A stored episode or setting
 * that still has one is read as "not filled in".
 */
const OLD_DIAGNOSES = new Set(['1101', '1204', '1310', '1402', '1505', '1607', '1703', '1808', '1906']);
export const realDiagnosis = (code: string | undefined | null) => (code && !OLD_DIAGNOSES.has(code.trim()) ? code.trim() : '');

/* ---------- AGB codes (Vektis AGB-register) ---------- */

/**
 * An AGB code is eight digits; the first two are the zorgsoort (90 for huidtherapeuten and their practices). Vektis
 * names no check digit (AGB Registratie & Controle v1.90, 08-09-2026, §2.8), so only the length is checked.
 */
export const agbOk = (value: string | undefined | null) => /^\d{8}$/.test((value ?? '').replace(/\s/g, ''));
export const cleanAgb = (value: string) => value.replace(/\s/g, '');
/** The demo's made-up codes looked like 99-104417: never a real one. */
export const madeUpAgb = (value: string | undefined | null) => /^99-\d{6}$/.test((value ?? '').trim());

/* ---------- Kwaliteitsregister Paramedici ---------- */

/**
 * The register number: the public search shows "bijv. 11 11 11 11 11 1"; diploma-only registrations get a DCP number
 * since July 2026. Neither format is published as a rule, so letters, digits and spaces are accepted.
 */
export const kpOk = (value: string | undefined | null) => /^[0-9A-Za-z][0-9A-Za-z .-]{3,24}$/.test((value ?? '').trim());

/** Re-registration after five years asks at least 160 points and 1,600 work hours (KP kwaliteitscriteria huidtherapeuten 2025-2030). */
export const KP_POINTS = 160;
export const KP_HOURS = 1600;

/* ---------- Numbers on the zorgnota ---------- */

const hex = (n: number) => n.toString(16).padStart(2, '0');

/** A zorgtrajectnummer: a UUID version 4 (Vektis GDS801), from the browser's random source or a seeded one. */
export function uuid4(r?: Rng): string {
  const bytes = Array.from({ length: 16 }, () => Math.floor((r ? r() : cryptoRandom()) * 256) & 255);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.map(hex).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const uuidOk = (value: string | undefined | null) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value ?? '');

/** A prestatiekoppelnummer: unique per practice and never used twice; Vektis allows up to twenty letters and digits. */
export const newKoppelnummer = () => Array.from({ length: 8 }, () => hex(Math.floor(cryptoRandom() * 256))).join('').toUpperCase();

function cryptoRandom(): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  return Math.random();
}
