import { TREATMENTS, type Treatment } from '@pure-clinics/shared';

import { BOOKING_DEFAULTS, isoDay, type BookingRules, type Catalog, type RemoteAppointment } from './api';

/** Pure's own treatments. Blanche Beauty Studio (brows, nails) is a business of its own, with its own app. */
export const PURE_TREATMENTS = TREATMENTS.filter((tr) => tr.category !== 'beauty');

/** The treatment in the app's own catalogue (photo, texts), if Huidly's id is one of Pure's. */
export const treatmentOf = (id: string): Treatment | undefined => PURE_TREATMENTS.find((tr) => tr.id === id);

const when = (a: RemoteAppointment) => (a.start ? new Date(a.start).getTime() : new Date(`${a.date}T12:00:00`).getTime());

/** Requests and appointments that are still ahead: asked for or confirmed, and not past. Soonest first. */
export function upcoming(list: RemoteAppointment[] | undefined, now = new Date()): RemoteAppointment[] {
  const today = isoDay(now);
  return (list ?? [])
    .filter((a) => (a.status === 'requested' || a.status === 'confirmed') && (a.start ? new Date(a.start).getTime() > now.getTime() : a.date >= today))
    .sort((a, b) => when(a) - when(b));
}

/** Whether it is still ahead: asked for or confirmed, and not started. */
export const cancellable = (a: RemoteAppointment, now = new Date()) =>
  (a.status === 'requested' || a.status === 'confirmed') && (a.start ? new Date(a.start).getTime() > now.getTime() : a.date >= isoDay(now));

const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const count = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

/** Huidly's booking rules from its catalogue (Kliniek › Online boeken), with Huidly's own defaults for what is missing. */
export function bookingRules(catalog: Pick<Catalog, 'booking'> | undefined | null): BookingRules {
  const b = catalog?.booking;
  if (!b) return BOOKING_DEFAULTS;
  return {
    open: b.open !== false,
    closedTreatments: list(b.closedTreatments),
    closedLocations: list(b.closedLocations),
    closedSpecialists: list(b.closedSpecialists),
    minHours: count(b.minHours, BOOKING_DEFAULTS.minHours),
    maxDays: count(b.maxDays, BOOKING_DEFAULTS.maxDays),
    cancel: {
      allowed: b.cancel?.allowed !== false,
      hoursBefore: count(b.cancel?.hoursBefore, BOOKING_DEFAULTS.cancel.hoursBefore),
    },
  };
}

/** Whether a treatment (and, when given, a clinic) can be asked for online right now. */
export const bookableOnline = (rules: BookingRules, treatment: string, location?: string) =>
  rules.open && !rules.closedTreatments.includes(treatment) && (!location || !rules.closedLocations.includes(location));

/**
 * Whether the client can cancel it in the app: a request the clinic has not confirmed yet can always be withdrawn; a
 * confirmed appointment only when Pure lets clients cancel online and more than `hoursBefore` hours before its start.
 * 'phone' when cancelling goes through the clinic, 'late' when the deadline has passed, 'ok' otherwise.
 */
export function cancelState(a: RemoteAppointment, rules: BookingRules, now = new Date()): 'ok' | 'phone' | 'late' {
  if (a.status === 'requested') return 'ok';
  if (!rules.cancel.allowed) return 'phone';
  const start = a.start ? new Date(a.start).getTime() : new Date(`${a.date}T00:00:00`).getTime();
  return start - now.getTime() > rules.cancel.hoursBefore * 3600 * 1000 ? 'ok' : 'late';
}
