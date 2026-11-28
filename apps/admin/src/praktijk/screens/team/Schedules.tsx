import { LOCATIONS, type LocationId } from '@pure-clinics/shared';
import { useMemo, useState } from 'react';

import { useAgendaNow } from '../../../data/live';
import { useI18n } from '../../../i18n';
import { usePraktijk } from '../../context';
import { demandAt, ROSTER_WEEKS, suggestRoster } from '../../data/roster';
import { scheduleOf, WEEKDAYS, type Schedule, type Slot } from '../../data/team';
import { Card, Chip, Seg, TableWrap } from '../../kit';
import { hourText, MemberPhoto, useChosen, useMembers, useSchedules, weekdayDate } from './shared';

const HOURS = Array.from({ length: 16 }, (_, i) => 7 + i);

const hoursOf = (s: Schedule) => WEEKDAYS.reduce((sum, d) => sum + (s[d]?.on ? s[d].to - s[d].from : 0), 0);

/** Weekly schedules as availability: the agenda, planner and online booking only plan inside them. */
export function SchedulesTab() {
  const i18n = useI18n();
  const { t } = i18n;
  const { demo } = usePraktijk();
  const [members] = useMembers();
  const [schedules, setSchedules] = useSchedules();
  const [chosen, setChosen] = useChosen();
  const active = members.filter((m) => m.active);
  const scheduleFor = (id: string) => schedules[id] ?? scheduleOf(members.find((m) => m.id === id)!);
  const setSlot = (id: string, day: number, change: Partial<Slot>) =>
    setSchedules((all) => {
      const current = all[id] ?? scheduleOf(members.find((m) => m.id === id)!);
      return { ...all, [id]: { ...current, [day]: { ...current[day], ...change } } };
    });
  const editing = active.find((m) => m.id === chosen) ?? active[0];
  const mine = scheduleFor(editing.id);

  return (
    <div className="pk-grid">
      <Card className="span-8" feature="s.schedules" eyebrow={t('pk.team.schEyebrow')} title={t('pk.team.schTitle')} help={t('pk.team.schHelp')}>
        <TableWrap label={t('pk.team.schEyebrow')}>
          <table className="pk-table pk-tm-week pk-sticky-start">
            <thead>
              <tr>
                <th>{t('pk.team.col.name')}</th>
                {WEEKDAYS.map((d) => (
                  <th key={d} className="pk-tm-center">
                    {i18n.weekdayShort(weekdayDate(d))}
                  </th>
                ))}
                <th className="end">{t('pk.team.schHours')}</th>
              </tr>
            </thead>
            <tbody>
              {active.map((m) => {
                const s = scheduleFor(m.id);
                return (
                  <tr key={m.id} aria-selected={m.id === editing.id} onClick={() => setChosen(m.id)}>
                    <td>
                      <span className="pk-tm-who">
                        <MemberPhoto member={m} size={24} />
                        {m.name}
                      </span>
                    </td>
                    {WEEKDAYS.map((d) => (
                      <td key={d} className="pk-tm-center">
                        <button
                          type="button"
                          className={`pk-tm-slot ${s[d]?.on ? 'on' : ''}`}
                          aria-pressed={Boolean(s[d]?.on)}
                          aria-label={`${m.name} · ${i18n.weekdayLong(weekdayDate(d))}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSlot(m.id, d, { on: !s[d]?.on });
                          }}
                        >
                          {s[d]?.on ? `${s[d].from}–${s[d].to}` : t('pk.team.schOff')}
                        </button>
                      </td>
                    ))}
                    <td className="end pk-num">{hoursOf(s)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </Card>

      <Card className="span-4" eyebrow={t('pk.team.schEyebrow')} title={t('pk.team.schEdit', { name: editing.name })}>
        <div className="pk-tm-who pk-tm-edit-who">
          <MemberPhoto member={editing} size={40} />
          <span className="pk-muted pk-small">{t('pk.team.schWeek', { n: hoursOf(mine) })}</span>
        </div>
        <ul className="pk-list pk-tm-edit">
          {WEEKDAYS.map((d) => {
            const slot = mine[d];
            return (
              <li key={d}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={slot.on}
                  aria-label={i18n.weekdayLong(weekdayDate(d))}
                  className="pk-switch"
                  onClick={() => setSlot(editing.id, d, { on: !slot.on })}
                >
                  <i />
                </button>
                <span className="pk-tm-day">{i18n.weekdayLong(weekdayDate(d))}</span>
                <select
                  className="pk-input pk-tm-select"
                  value={slot.from}
                  disabled={!slot.on}
                  aria-label={t('pk.team.schFrom')}
                  onChange={(e) => setSlot(editing.id, d, { from: Math.min(Number(e.target.value), slot.to - 1) })}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourText(h)}
                    </option>
                  ))}
                </select>
                <select
                  className="pk-input pk-tm-select"
                  value={slot.to}
                  disabled={!slot.on}
                  aria-label={t('pk.team.schTo')}
                  onChange={(e) => setSlot(editing.id, d, { to: Math.max(Number(e.target.value), slot.from + 1) })}
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {hourText(h)}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
        <button className="btn btn-primary btn-small" onClick={() => demo(t('pk.team.schSaved', { name: editing.name }))}>
          {t('pk.common.save')}
        </button>
      </Card>
      <RosterAdvice schedules={schedules} scheduleFor={scheduleFor} onApply={(id, s) => setSchedules((all) => ({ ...all, [id]: s }))} />
    </div>
  );
}

/**
 * The roster proposal: per clinic, everyone's working days moved to where the agenda of the last weeks was busiest for
 * what she does (data/roster.ts). Taking it over changes her week here, which the agenda and planner follow.
 */
function RosterAdvice({
  schedules,
  scheduleFor,
  onApply,
}: {
  schedules: Record<string, Schedule>;
  scheduleFor: (id: string) => Schedule;
  onApply: (id: string, s: Schedule) => void;
}) {
  const i18n = useI18n();
  const { t, num } = i18n;
  const { today, demo } = usePraktijk();
  const agenda = useAgendaNow();
  const [members] = useMembers();
  const [where, setWhere] = useState<LocationId>(LOCATIONS[0].id);
  const demand = useMemo(() => demandAt(where, today, agenda), [where, today, agenda]);
  const advice = useMemo(() => suggestRoster({ locationId: where, members, schedules, demand }), [where, members, schedules, demand]);
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? id;
  const daysOf = (s: Schedule) => WEEKDAYS.filter((d) => s[d]?.on);
  const changed = advice.filter((a) => daysOf(scheduleFor(a.memberId)).join() !== a.days.join());
  const apply = (list: typeof advice) => {
    for (const a of list) onApply(a.memberId, a.schedule);
    demo(list.length === 1 ? t('pk.team.roster.applied', { name: nameOf(list[0].memberId) }) : t('pk.team.roster.appliedAll', { n: list.length }));
  };
  return (
    <Card
      className="span-12"
      eyebrow={t('pk.team.roster.eyebrow')}
      title={t('pk.team.roster.title')}
      help={t('pk.team.roster.help', { weeks: ROSTER_WEEKS })}
      actions={
        <Seg value={where} onChange={setWhere} label={t('pk.common.location')} options={LOCATIONS.map((l) => ({ value: l.id, label: l.city }))} />
      }
    >
      <TableWrap label={t('pk.team.roster.eyebrow')}>
        <table className="pk-table">
          <thead>
            <tr>
              <th>{t('pk.team.col.name')}</th>
              <th>{t('pk.team.roster.now')}</th>
              <th>{t('pk.team.roster.advice')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {advice.map((a) => {
              const now = daysOf(scheduleFor(a.memberId));
              const same = now.join() === a.days.join();
              return (
                <tr key={a.memberId}>
                  <td className="pk-cell-main">{nameOf(a.memberId)}</td>
                  <td className="pk-muted">{now.map((d) => i18n.weekdayShort(weekdayDate(d))).join(' · ') || '–'}</td>
                  <td>
                    <span className="pk-row pk-tm-roster">
                      {a.days.map((d) => (
                        <Chip key={d} tone={now.includes(d) ? 'outline' : 'brand'}>
                          {i18n.weekdayShort(weekdayDate(d))} · {t('pk.team.roster.hours', { n: num(a.load[d]) })}
                        </Chip>
                      ))}
                    </span>
                  </td>
                  <td className="end">
                    {same ? (
                      <span className="pk-muted pk-small">{t('pk.team.roster.same')}</span>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-small" onClick={() => apply([a])}>
                        {t('pk.team.roster.apply')}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableWrap>
      {changed.length > 1 ? (
        <button type="button" className="btn btn-primary btn-small" onClick={() => apply(changed)}>
          {t('pk.team.roster.applyAll', { n: changed.length })}
        </button>
      ) : null}
    </Card>
  );
}
