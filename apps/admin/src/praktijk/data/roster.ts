import { addDays, locationById, startOfDay, type LocationId, type TreatmentCategory } from '@pure-clinics/shared';

import { diaryOn } from '../../data/live';
import type { AgendaState } from './agenda';
import { STAFF } from './core';
import { WEEKDAYS, type Member, type Schedule } from './team';

// A roster like a manager would draw it: look at the agenda of the last weeks, see on which weekdays the work for each
// kind of treatment piles up, and put people on those days, as many days as their contract asks, so that the busiest
// days get covered first and nobody works a day that is already covered while a busier one is not.

/** How far back the agenda is read. */
export const ROSTER_WEEKS = 8;

/** Booked hours per weekday at a clinic, per treatment category, on average over the weeks read. */
export type Demand = Record<number, Partial<Record<TreatmentCategory, number>>>;

/** What the agenda of the last weeks asked for at a clinic, per weekday and category. */
export function demandAt(locationId: LocationId, today: Date, agenda: AgendaState, weeks = ROSTER_WEEKS): Demand {
  const out: Demand = Object.fromEntries(WEEKDAYS.map((d) => [d, {}]));
  const day0 = startOfDay(today);
  for (let back = 1; back <= weeks * 7; back++) {
    const day = addDays(day0, -back);
    const wd = day.getDay();
    if (!out[wd]) continue;
    for (const a of diaryOn(day, agenda)) {
      if (a.clinic !== locationId) continue;
      const cat = a.treatment.category;
      out[wd][cat] = (out[wd][cat] ?? 0) + (a.end.getTime() - a.start.getTime()) / 3600000 / weeks;
    }
  }
  return out;
}

const sum = (d: Partial<Record<TreatmentCategory, number>>, cats: TreatmentCategory[] | null) =>
  Object.entries(d).reduce((n, [c, h]) => n + (cats === null || cats.includes(c as TreatmentCategory) ? (h ?? 0) : 0), 0);

/** The hours a member's week asks for now, from her schedule. */
export const weekHours = (s: Schedule) => WEEKDAYS.reduce((n, d) => n + (s[d]?.on ? s[d].to - s[d].from : 0), 0);

export type RosterAdvice = {
  memberId: string;
  /** The weekdays to work, busiest first in the reckoning, sorted Monday to Saturday. */
  days: number[];
  /** Booked hours on each of those weekdays for what she does, on average. */
  load: Record<number, number>;
  schedule: Schedule;
};

/**
 * A roster for the team of one clinic. Everyone keeps as many days as her week now has (or `daysWanted`), at the
 * clinic's hours; who does treatments gets the weekdays where her kind of treatment is busiest and least covered, the
 * front desk the busiest days overall.
 */
export function suggestRoster(input: {
  locationId: LocationId;
  members: Member[];
  schedules: Record<string, Schedule>;
  demand: Demand;
  daysWanted?: Record<string, number>;
}): RosterAdvice[] {
  const { locationId, members, schedules, demand } = input;
  const hours = locationById(locationId).hours;
  // A weekday the clinic is open, with the length of its day.
  const open = WEEKDAYS.filter((d) => hours[d]);
  const length = (d: number) => (hours[d] ? hours[d]!.close - hours[d]!.open : 8);
  // What is still uncovered per weekday and category; every person on a day covers one day's length of work.
  const left: Demand = Object.fromEntries(open.map((d) => [d, { ...demand[d] }]));
  const people = members
    .filter((m) => m.active && m.locationId === locationId)
    .map((m) => {
      const cats = m.staffId ? (STAFF.find((s) => s.id === m.staffId)?.categories ?? null) : null;
      const current = schedules[m.id];
      const days = input.daysWanted?.[m.id] ?? (current ? WEEKDAYS.filter((d) => current[d]?.on).length : m.days.length);
      // The front desk (no treatments of its own) follows the whole day's work.
      return { m, cats: cats && cats.length ? cats : null, want: Math.max(0, Math.min(open.length, days)), got: [] as number[] };
    })
    // Specialists first, in order of how few categories they cover (they have the fewest options), the desk last.
    .sort((a, b) => (a.cats ? a.cats.length : 99) - (b.cats ? b.cats.length : 99));

  for (let round = 0; round < open.length; round++) {
    for (const p of people) {
      if (p.got.length >= p.want) continue;
      const best = open
        .filter((d) => !p.got.includes(d))
        .map((d) => ({ d, need: sum(left[d], p.cats) }))
        .sort((a, b) => b.need - a.need || a.d - b.d)[0];
      if (!best) continue;
      p.got.push(best.d);
      // Her day covers up to one day's length of her kind of work.
      let cover = length(best.d);
      for (const [c, h] of Object.entries(left[best.d])) {
        if (p.cats !== null && !p.cats.includes(c as TreatmentCategory)) continue;
        const take = Math.min(h ?? 0, cover);
        left[best.d][c as TreatmentCategory] = (h ?? 0) - take;
        cover -= take;
        if (cover <= 0) break;
      }
    }
  }

  return people.map(({ m, cats, got }) => {
    const days = [...got].sort((a, b) => a - b);
    const schedule: Schedule = Object.fromEntries(
      WEEKDAYS.map((d) => [d, { on: days.includes(d), from: hours[d]?.open ?? 9, to: hours[d]?.close ?? 17 }]),
    );
    return { memberId: m.id, days, load: Object.fromEntries(days.map((d) => [d, Math.round(sum(demand[d] ?? {}, cats) * 10) / 10])), schedule };
  });
}

