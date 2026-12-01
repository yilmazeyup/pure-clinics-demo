import { Children, isValidElement, useMemo, useState, type ReactElement, type ReactNode } from 'react';

import { useI18n } from '../i18n';
import { PkIcon } from './icons';
import { Modal } from './kit';

// The program's own pickers, used instead of the browser's: a choice from a list opens a panel from the right with a
// search box (and, where more than one may be chosen, ticks), and a date or time opens a calendar with the hours of the
// day and, for leave, the morning, the afternoon or the whole day. Both take the same props as the <select> and <input>
// they replace, so a screen keeps its own onChange.

type Opt = { value: string; label: string; disabled?: boolean; group?: string };
type ChangeLike = { target: { value: string }; currentTarget: { value: string } };
const change = (value: string): ChangeLike => ({ target: { value }, currentTarget: { value } });

/** The <option>s inside a select (also in arrays, fragments and <optgroup>s), as a plain list. */
function optionsOf(children: ReactNode, group?: string): Opt[] {
  const out: Opt[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean; label?: string }>;
    if (el.type === 'option') {
      const label = Children.toArray(el.props.children).join('');
      out.push({ value: String(el.props.value ?? label), label, disabled: el.props.disabled, group });
    } else if (el.type === 'optgroup') out.push(...optionsOf(el.props.children, el.props.label));
    else out.push(...optionsOf(el.props.children, group));
  });
  return out;
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

type SelectProps = {
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: ChangeLike) => void;
  children?: ReactNode;
  className?: string;
  disabled?: boolean;
  id?: string;
  title?: string;
  'aria-label'?: string;
  required?: boolean;
  name?: string;
};

/**
 * A choice from a list, in place of <select>: shows the chosen one; a click opens a panel from the right with every
 * option, a search box when there are more than six, and the chosen one ticked.
 */
export function Select({ value: given, defaultValue, onChange, children, className = '', disabled, id, title, 'aria-label': ariaLabel }: SelectProps) {
  const { t } = useI18n();
  const options = useMemo(() => optionsOf(children), [children]);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  // Without a value of its own from the screen, the choice is kept here.
  const [own, setOwn] = useState(String(defaultValue ?? options[0]?.value ?? ''));
  const value = given ?? own;
  const current = options.find((o) => o.value === String(value ?? ''));
  const shown = q ? options.filter((o) => fold(o.label).includes(fold(q))) : options;
  const label = ariaLabel ?? title ?? current?.label ?? '';
  return (
    <>
      <button
        type="button"
        id={id}
        className={`pk-input pk-pick ${className}`}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={ariaLabel}
        title={title}
        onClick={() => setOpen(true)}
      >
        <span className="pk-pick-value">{current?.label ?? '—'}</span>
        <PkIcon name="chevronDown" size={14} />
      </button>
      <Modal open={open} title={label} onClose={() => (setOpen(false), setQ(''))}>
        {options.length > 6 ? (
          <label className="pk-search-box pk-pick-search">
            <PkIcon name="search" size={16} />
            <input className="pk-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('pk.pick.search')} aria-label={t('pk.pick.search')} />
          </label>
        ) : null}
        <ul className="pk-pick-list" role="listbox" aria-label={label}>
          {shown.map((o, i) => (
            <li key={`${o.value}-${i}`}>
              {o.group && o.group !== shown[i - 1]?.group ? <span className="eyebrow pk-pick-group">{o.group}</span> : null}
              <button
                type="button"
                role="option"
                aria-selected={o.value === current?.value}
                className={`pk-pick-option ${o.value === current?.value ? 'is-on' : ''}`}
                disabled={o.disabled}
                onClick={() => {
                  if (given === undefined) setOwn(o.value);
                  onChange?.(change(o.value));
                  setOpen(false);
                  setQ('');
                }}
              >
                <span>{o.label}</span>
                {o.value === current?.value ? <PkIcon name="check" size={16} /> : null}
              </button>
            </li>
          ))}
          {!shown.length ? <li className="pk-muted pk-small">{t('pk.pick.none')}</li> : null}
        </ul>
      </Modal>
    </>
  );
}

/** More than one choice from a list: ticks, a search box, and "all" / "none". */
export function MultiSelect({
  value,
  options,
  onChange,
  label,
  className = '',
}: {
  value: string[];
  options: { value: string; label: string }[];
  onChange: (next: string[]) => void;
  label: string;
  className?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const shown = q ? options.filter((o) => fold(o.label).includes(fold(q))) : options;
  const summary = !value.length || value.length === options.length ? t('pk.pick.all') : value.length === 1 ? (options.find((o) => o.value === value[0])?.label ?? '') : t('pk.pick.some', { n: value.length });
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <>
      <button type="button" className={`pk-input pk-pick ${className}`} aria-haspopup="dialog" aria-label={label} onClick={() => setOpen(true)}>
        <span className="pk-pick-value">{summary}</span>
        <PkIcon name="chevronDown" size={14} />
      </button>
      <Modal
        open={open}
        title={label}
        onClose={() => (setOpen(false), setQ(''))}
        footer={
          <>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => onChange([])}>
              {t('pk.pick.clear')}
            </button>
            <button type="button" className="btn btn-primary btn-small" onClick={() => (setOpen(false), setQ(''))}>
              {t('pk.pick.done')}
            </button>
          </>
        }
      >
        {options.length > 6 ? (
          <label className="pk-search-box pk-pick-search">
            <PkIcon name="search" size={16} />
            <input className="pk-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('pk.pick.search')} aria-label={t('pk.pick.search')} />
          </label>
        ) : null}
        <ul className="pk-pick-list">
          {shown.map((o) => (
            <li key={o.value}>
              <label className={`pk-pick-option ${value.includes(o.value) ? 'is-on' : ''}`}>
                <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} />
                <span>{o.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

/* ---------- Dates and times ---------- */

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? new Date(Number(v.slice(0, 4)), Number(v.slice(5, 7)) - 1, Number(v.slice(8, 10))) : null);

type DateProps = {
  type?: 'date' | 'time' | 'datetime-local';
  value?: string;
  defaultValue?: string;
  onChange?: (e: ChangeLike) => void;
  className?: string;
  disabled?: boolean;
  min?: string;
  max?: string;
  step?: number | string;
  id?: string;
  required?: boolean;
  'aria-label'?: string;
};

/** The day's times to choose from, every quarter of an hour from 7:00 to 22:00. */
const TIMES = Array.from({ length: (22 - 7) * 4 + 1 }, (_, i) => `${pad(7 + Math.floor(i / 4))}:${pad((i % 4) * 15)}`);

/**
 * A date, a time or both, in place of <input type="date|time|datetime-local">: a calendar of the month with the weeks
 * starting on Monday and the hours of the day in quarters, in a panel from the right.
 */
export function DateInput({ type = 'date', value: given, defaultValue, onChange: report, className = '', disabled, min, max, id, 'aria-label': ariaLabel }: DateProps) {
  const i18n = useI18n();
  const { t } = i18n;
  const [open, setOpen] = useState(false);
  // Without a value of its own from the screen, the date is kept here.
  const [own, setOwn] = useState(defaultValue ?? '');
  const value = given ?? own;
  const onChange = (e: ChangeLike) => {
    if (given === undefined) setOwn(e.target.value);
    report?.(e);
  };
  const day = type === 'time' ? null : parseDay(value);
  const time = type === 'date' ? '' : type === 'time' ? value.slice(0, 5) : value.slice(11, 16);
  const [month, setMonth] = useState(() => {
    const d = day ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const emit = (d: Date | null, hhmm: string) => {
    const next = type === 'date' ? (d ? isoDay(d) : '') : type === 'time' ? hhmm : d ? `${isoDay(d)}T${hhmm || '09:00'}` : '';
    onChange(change(next));
  };
  const shown = type === 'time' ? time || '—' : day ? `${i18n.dayLong(day)}${type === 'datetime-local' && time ? ` · ${time}` : ''}` : '—';
  // The weeks of the month, Monday first.
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  const minD = min ? parseDay(min) : null;
  const maxD = max ? parseDay(max) : null;
  const today = isoDay(new Date());
  return (
    <>
      <button type="button" id={id} className={`pk-input pk-pick ${className}`} disabled={disabled} aria-haspopup="dialog" aria-label={ariaLabel} onClick={() => setOpen(true)}>
        <PkIcon name={type === 'time' ? 'clock' : 'calendar'} size={15} />
        <span className="pk-pick-value">{shown}</span>
      </button>
      <Modal open={open} title={ariaLabel ?? t(type === 'time' ? 'pk.pick.time' : 'pk.pick.date')} onClose={() => setOpen(false)}>
        {type !== 'time' ? (
          <div className="pk-cal">
            <div className="pk-cal-head">
              <button type="button" className="icon-button small" aria-label={t('pk.pick.prev')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
                <PkIcon name="chevronStart" size={16} />
              </button>
              <strong>{new Intl.DateTimeFormat(i18n.locale === 'ar' ? 'ar-u-nu-latn' : i18n.locale, { month: 'long', year: 'numeric' }).format(month)}</strong>
              <button type="button" className="icon-button small" aria-label={t('pk.pick.next')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
                <PkIcon name="chevronEnd" size={16} />
              </button>
            </div>
            <div className="pk-cal-grid" role="grid">
              {cells.slice(0, 7).map((d) => (
                <span key={`h-${d.getDay()}`} className="pk-cal-dow">
                  {i18n.weekdayShort(d)}
                </span>
              ))}
              {cells.map((d) => {
                const iso = isoDay(d);
                const off = (minD && d < minD) || (maxD && d > maxD);
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={Boolean(off)}
                    className={`pk-cal-day ${d.getMonth() !== month.getMonth() ? 'is-out' : ''} ${day && iso === isoDay(day) ? 'is-on' : ''} ${iso === today ? 'is-today' : ''}`}
                    onClick={() => {
                      emit(d, time);
                      if (type === 'date') setOpen(false);
                    }}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>
            <div className="pk-row">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => (emit(new Date(), time), type === 'date' && setOpen(false))}>
                {t('pk.pick.today')}
              </button>
              {value ? (
                <button type="button" className="btn btn-ghost btn-small" onClick={() => (onChange(change('')), setOpen(false))}>
                  {t('pk.pick.clear')}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {type !== 'date' ? (
          <div className="pk-times">
            {TIMES.map((hhmm) => (
              <button
                key={hhmm}
                type="button"
                className={`pk-time ${hhmm === time ? 'is-on' : ''}`}
                onClick={() => {
                  emit(day ?? new Date(), hhmm);
                  setOpen(false);
                }}
              >
                {hhmm}
              </button>
            ))}
          </div>
        ) : null}
      </Modal>
    </>
  );
}

/** Part of a day off: the whole day, only the morning or only the afternoon. */
export type DayPart = 'day' | 'morning' | 'afternoon';
/** The hours a part of a day covers, for leave. */
export const PART_HOURS: Record<DayPart, [number, number]> = { day: [0, 24], morning: [0, 12.5], afternoon: [12.5, 24] };
