import { LOCATIONS, PURE_CLINICS, type LocationId } from '@pure-clinics/shared';

import { LOCATION_AGB, PRACTICE } from './core';

// The business's own details, as they go on every invoice, credit note and purchase order: kept at Huidly as the piece
// "settings.business" and entered in Instellingen › Praktijkgegevens. A Dutch invoice needs the name and address, the
// KvK number and the btw-identificatienummer of whoever sends it; the IBAN tells the client where to pay.

export type BusinessDetails = {
  name: string;
  street: string;
  postcode: string;
  city: string;
  email: string;
  phone: string;
  /** Kamer van Koophandel: eight digits. */
  kvk: string;
  /** btw-identificatienummer: NL, nine digits, B, two digits. */
  btw: string;
  iban: string;
  agb: string;
  agbLocations: Record<LocationId, string>;
};

/** The built-in details: the made-up numbers of the demo, to be replaced before the first real invoice. */
export function seedBusiness(): BusinessDetails {
  const [first] = LOCATIONS;
  const [street, rest = ''] = first.address.split(', ');
  return {
    name: PRACTICE.name,
    street,
    postcode: rest,
    city: first.city,
    email: PURE_CLINICS.email,
    phone: PURE_CLINICS.phone,
    kvk: PRACTICE.kvk,
    btw: '',
    iban: PRACTICE.iban,
    agb: PRACTICE.agb,
    agbLocations: { ...LOCATION_AGB },
  };
}

const compact = (s: string) => s.replace(/\s+/g, '').toUpperCase();

/** An IBAN passes the mod-97 check every bank uses. */
export function ibanOk(value: string): boolean {
  const s = compact(value);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const moved = s.slice(4) + s.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rest = 0;
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1;
}

export const kvkOk = (value: string) => /^\d{8}$/.test(compact(value)) && compact(value) !== '00000000';
export const btwOk = (value: string) => /^NL\d{9}B\d{2}$/.test(compact(value));

export type DetailIssue = 'name' | 'address' | 'kvk' | 'btw' | 'iban';

/** What is still missing or wrong for an official invoice. */
export function businessIssues(b: BusinessDetails): DetailIssue[] {
  const out: DetailIssue[] = [];
  if (!b.name.trim()) out.push('name');
  if (!b.street.trim() || !/^\d{4}\s?[A-Z]{2}$/i.test(b.postcode.trim()) || !b.city.trim()) out.push('address');
  if (!kvkOk(b.kvk)) out.push('kvk');
  if (!btwOk(b.btw)) out.push('btw');
  if (!ibanOk(b.iban)) out.push('iban');
  return out;
}

/** How a number is written on the invoice: the btw-id and IBAN in their usual groups. */
export const showIban = (v: string) => compact(v).replace(/(.{4})/g, '$1 ').trim();
export const showBtw = (v: string) => compact(v);
