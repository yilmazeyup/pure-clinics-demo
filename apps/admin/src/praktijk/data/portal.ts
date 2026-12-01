import { SPECIALISTS, TREATMENTS, type LocationId, type SpecialistId, type TreatmentId } from '@pure-clinics/shared';

// Online boeken: how clients ask for an appointment on the business's own website and in its app. Those use Huidly's
// customer API (docs/customer-api.md), which reads this very piece (api/src/lib/customer.js bookingOf): what is closed
// here gets no free days there, and a request for it is refused.

/** The piece at Huidly that holds these settings; every team member sees the same. */
export const PORTAL_KEY = 'portal.settings';

export type PortalSettings = {
  /** Online booking is on; off, the site and app offer no days at all. */
  open: boolean;
  /** Treatments, locations and specialists that are not offered online. */
  closedTreatments: TreatmentId[];
  closedLocations: LocationId[];
  closedSpecialists: SpecialistId[];
  /** Booking window: at least this many hours ahead, at most this many weeks ahead. */
  minHours: number;
  maxWeeks: number;
  /** Whether a client may cancel a confirmed appointment herself, and until how many hours before it. */
  allowCancel: boolean;
  cancelHours: number;
  /** The booking page on the business's own website; the links and the invitations use it ('' while unknown). */
  bookingUrl: string;
};

/** What holds while nobody changed anything: the same values as BOOKING_DEFAULTS in api/src/lib/customer.js. */
export const seedPortal = (): PortalSettings => ({
  open: true,
  closedTreatments: [],
  closedLocations: [],
  closedSpecialists: [],
  minHours: 0,
  maxWeeks: 16,
  allowCancel: true,
  cancelHours: 24,
  bookingUrl: '',
});

/** The stored settings with the defaults for anything missing. */
export const portalOf = (stored: Partial<PortalSettings> | null | undefined): PortalSettings => ({ ...seedPortal(), ...(stored ?? {}) });

/** What the site and app offer: the customer API's catalogue leaves the beauty studio out (app/scripts/catalog-entry.ts). */
export const ONLINE_TREATMENTS = TREATMENTS.filter((t) => t.category !== 'beauty');
export const ONLINE_SPECIALISTS = SPECIALISTS.filter((s) => s.categories.some((c) => c !== 'beauty'));

/** A web address someone typed, made whole ("pureclinics.nl/afspraak" → "https://pureclinics.nl/afspraak"); '' if it is none. */
export function webAddress(value: string): string {
  const text = value.trim();
  if (!text) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

/** A link to the booking page with a choice made already: the sites Huidly builds read ?behandeling= and ?locatie=. */
export function bookingLink(page: string, params: { behandeling?: string; locatie?: string } = {}): string {
  const url = new URL(page);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  return url.href;
}

/** The invitation to book online, in Dutch (the business writes to its clients in Dutch). */
export function inviteMail(first: string, business: string, page: string): { subject: string; body: string } {
  return {
    subject: `Je afspraak bij ${business} nu ook online`,
    body: [
      `Beste ${first || 'cliënt'},`,
      '',
      `Je kunt voortaan zelf online een afspraak aanvragen bij ${business}. Kies de behandeling, de locatie en een dag en dagdeel die je goed uitkomen. Wij bevestigen de precieze tijd per e-mail.`,
      '',
      page,
      '',
      'Hartelijke groet,',
      business,
    ].join('\n'),
  };
}
