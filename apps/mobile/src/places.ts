import { LOCATIONS, weekdayShort, type ClinicLocation, type Locale, type LocationId } from '@pure-clinics/shared';

/** City names stay left-to-right inside Arabic text, so "'s-Hertogenbosch" keeps its apostrophe in front. */
export function cityName(location: ClinicLocation): string {
  return `‎${location.city}`;
}

export function cityOf(id: string | undefined | null): string {
  const location = LOCATIONS.find((l) => l.id === id);
  return location ? cityName(location) : (id ?? '');
}

export function locationOf(id: string | undefined | null): ClinicLocation | undefined {
  return LOCATIONS.find((l) => l.id === (id as LocationId));
}

/** A route to the clinic in the phone's maps, or Google Maps in a browser. */
export function routeUrl(location: ClinicLocation): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Pure Clinics, ${location.address} ${location.city}`)}`;
}

/** Monday first, as the week goes in the Netherlands; the numbers are Date#getDay(). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/**
 * The days a clinic is open, from its opening hours (Huidly's): three or more days in a row as a span ("ma–za"),
 * others one by one ("di, wo, vr, za"). Empty when it is closed all week.
 */
export function openDays(location: ClinicLocation, locale: Locale): string {
  // 4 January 2026 was a Sunday, so 4 + n is weekday n.
  const name = (dow: number) => weekdayShort(new Date(2026, 0, 4 + dow), locale);
  const runs: number[][] = [];
  for (const dow of WEEK) {
    if (!location.hours[dow]) continue;
    const last = runs[runs.length - 1];
    if (last && WEEK.indexOf(last[last.length - 1]) === WEEK.indexOf(dow) - 1) last.push(dow);
    else runs.push([dow]);
  }
  const parts = runs.flatMap((run) => (run.length >= 3 ? [`${name(run[0])}–${name(run[run.length - 1])}`] : run.map(name)));
  return parts.join(locale === 'ar' ? '، ' : ', ');
}
