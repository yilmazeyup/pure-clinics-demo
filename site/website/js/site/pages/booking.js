// Afspraak maken: treatment, clinic, day and part of the day, who you are, a note. The request goes to Huidly, where
// Pure's team sees it in Kliniek › Agenda › Aanvragen and confirms the exact time (Pure's agenda still runs in
// SkinAdmin, so the site never promises a slot). Days and parts come from Huidly's /availability.
// What can be booked online is Pure's choice in Kliniek › Online boeken (Huidly's catalog.booking, site/core.js): closed
// treatments and clinics are not offered, a link to one says so, and with online booking off the page gives Pure's phone
// and e-mail instead of the form.
import {
  $,
  L,
  LOCALE,
  S,
  bookingOpen,
  byId,
  data,
  emailLink,
  esc,
  img,
  link,
  onLang,
  params,
  phoneLink,
  photo,
  placesFor,
  priceLine,
  refreshCatalog,
  state,
  telHref,
  treatmentOnline,
  treatments,
} from '../core.js';
import { account } from '../account.js';
import { PART_KEY, api } from '../api.js';
import { errorText, signIn } from '../signin.js';
import { track } from '../track.js';

const asked = { treatment: params.get('behandeling'), location: params.get('locatie') };
const choice = { treatment: asked.treatment, location: asked.location, date: null, part: null };
/** Days that can be asked for: the next four weeks, or fewer when Pure keeps a shorter window (booking.maxDays). */
const dayCount = () => Math.max(0, Math.min(28, Math.floor(data.booking.maxDays ?? 28)));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const loc = () => data.locations.find((l) => l.id === choice.location);
const partText = (p) => S('part_' + (PART_KEY[p] ?? p));

/** Keeps the choice within what can be booked online now: the intake (or the first open treatment), an open clinic. */
function settle() {
  if (!treatmentOnline(choice.treatment)) choice.treatment = treatmentOnline('consult') ? 'consult' : (treatments.find((t) => treatmentOnline(t.id))?.id ?? null);
  const places = placesFor(choice.treatment);
  if (!places.some((l) => l.id === choice.location)) {
    choice.location = places.length === 1 ? places[0].id : null;
    choice.date = null;
    choice.part = null;
  }
}

/** A link (?behandeling= / ?locatie=) that asked for something Pure does not take online right now. */
function notices() {
  const out = [];
  const t = byId[asked.treatment];
  if (t && !treatmentOnline(t.id)) out.push(S('bookTreatClosed', { t: esc(L(t.name)), phone: phoneLink() }));
  const l = data.locations.find((x) => x.id === asked.location);
  if (l && !placesFor(null).some((x) => x.id === l.id)) out.push(S('bookPlaceClosed', { c: esc(l.city), phone: phoneLink() }));
  return out;
}

/** The days that can be asked for: from Huidly, or (when it cannot be reached) from the opening hours. */
const cache = new Map();
async function availability() {
  const key = `${choice.treatment}|${choice.location}`;
  if (cache.has(key)) return cache.get(key);
  const n = dayCount();
  const from = new Date();
  from.setDate(from.getDate() + 1);
  const to = new Date();
  to.setDate(to.getDate() + n);
  let answer = { days: new Map(), closed: false };
  if (n > 0) {
    try {
      const r = await api.availability({ treatment: choice.treatment, location: choice.location, from: iso(from), to: iso(to) });
      answer = { days: new Map((r?.days ?? []).map((d) => [d.date, d.parts ?? []])), closed: !!r?.closed };
    } catch {
      answer = { days: new Map(byHours(from, n).map((d) => [d.date, d.parts])), closed: false };
    }
  }
  cache.set(key, answer);
  return answer;
}
function byHours(from, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(from);
    d.setDate(from.getDate() + i);
    const h = loc()?.hours[d.getDay()];
    if (!h) continue;
    out.push({ date: iso(d), parts: data.dayParts.filter((p) => h.open < p.to && h.close > p.from + 0.5).map((p) => p.id) });
  }
  return out;
}

export function start() {
  const box = $('#booking');
  const grid = $('.flow-grid');
  let rules = '';
  let askedAgain = false;

  /** Online booking off (or nothing left to book): Pure's phone and e-mail instead of the form. */
  const drawClosed = () => {
    const closed = !bookingOpen();
    $('#b-closed').hidden = !closed;
    $('#b-flow-note').hidden = closed;
    grid.style.display = closed ? 'none' : '';
    $('#b-closed').innerHTML = closed
      ? `<p class="lede">${S('bookClosed')}</p>
        <p class="note">${S('bookClosedText', { phone: phoneLink(), email: emailLink() })}</p>
        <div class="hero-actions"><a class="btn btn-solid" href="${telHref()}">${S('callUs')}</a><a class="btn btn-line" href="mailto:${esc(data.clinic.email)}">${S('mailUs')}</a></div>`
      : '';
    return closed;
  };

  const drawNotices = () => {
    $('#b-notices').innerHTML = notices()
      .map((n) => `<p class="notice">${n}</p>`)
      .join('');
  };

  const drawTreatments = () => {
    $('#b-treat').innerHTML = ['consult', 'removal', 'conditions', 'skin', 'hair']
      .map((g) => {
        const list = treatments.filter((t) => t.category === g && treatmentOnline(t.id));
        return list.length
          ? `<optgroup label="${esc(S('cat_' + g))}">${list
              .map((t) => `<option value="${t.id}"${t.id === choice.treatment ? ' selected' : ''}>${esc(L(t.name))} · ${esc(priceLine(t))}</option>`)
              .join('')}</optgroup>`
          : '';
      })
      .join('');
    $('#b-treat-note').textContent = choice.treatment === 'consult' ? S('intakeNote') : S('notSureNote');
  };

  const drawPlaces = () => {
    $('#b-places').innerHTML = placesFor(choice.treatment)
      .map(
        (l) => `<label class="choice"><input type="radio" name="location" value="${l.id}"${l.id === choice.location ? ' checked' : ''} /><span><b>${esc(l.city)}</b><small>${esc(l.address)}</small></span></label>`,
      )
      .join('');
  };

  let drawing = 0;
  const drawDays = async () => {
    const daysBox = $('#b-days');
    if (!choice.location) {
      daysBox.innerHTML = `<p class="fine">${S('pickPlaceFirst')}</p>`;
      $('#b-parts').innerHTML = '';
      return;
    }
    const run = ++drawing;
    if (!cache.has(`${choice.treatment}|${choice.location}`)) daysBox.innerHTML = `<p class="fine">${S('loading')}</p>`;
    const { days: open, closed } = await availability();
    if (run !== drawing) return;
    if (closed) {
      // Huidly closed this choice after our copy of its rules: say so, and ask for the rules again once.
      daysBox.innerHTML = `<p class="notice">${S('daysClosed', { phone: phoneLink() })}</p>`;
      $('#b-parts').innerHTML = '';
      choice.date = null;
      choice.part = null;
      drawSummary();
      if (!askedAgain) {
        askedAgain = true;
        refreshCatalog();
      }
      return;
    }
    const fmtDay = new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'short' });
    const fmtDate = new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'short' });
    const out = [];
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    for (let i = 1; i <= dayCount(); i++) {
      const day = new Date(d);
      day.setDate(d.getDate() + i);
      const id = iso(day);
      const ok = (open.get(id) ?? []).length > 0;
      out.push(
        `<label class="day${ok ? '' : ' closed'}"><input type="radio" name="date" value="${id}"${ok ? '' : ' disabled'}${id === choice.date ? ' checked' : ''} /><span><small>${fmtDay.format(day)}</small><b>${fmtDate.format(day)}</b></span></label>`,
      );
    }
    daysBox.innerHTML = out.join('');
    if (choice.date && !open.get(choice.date)?.length) choice.date = null;
    if (choice.date) {
      const parts = open.get(choice.date);
      if (!parts.includes(choice.part)) choice.part = null;
      $('#b-parts').innerHTML = parts
        .map((p) => `<label class="choice small"><input type="radio" name="part" value="${p}"${p === choice.part ? ' checked' : ''} /><span><b>${partText(p)}</b></span></label>`)
        .join('');
    } else $('#b-parts').innerHTML = `<p class="fine">${S('pickDayFirst')}</p>`;
    drawSummary();
  };

  const drawYou = () => {
    const me = account.current();
    const you = $('#b-you');
    if (me) {
      you.innerHTML = `<div class="you"><p><b>${esc(me.name ?? '')}</b><br />${esc(me.email ?? '')}${me.phone ? ` · ${esc(me.phone)}` : ''}</p><button type="button" class="link-arrow" id="b-signout">${S('notYou')}</button></div>`;
      $('#b-signout').addEventListener('click', () => account.signOut());
    } else {
      signIn(you, { intro: S('signInToBook') });
    }
  };

  const drawSummary = () => {
    const t = byId[choice.treatment];
    if (!t) return;
    const l = loc();
    const date = choice.date ? new Intl.DateTimeFormat(LOCALE[state.lang], { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(choice.date + 'T12:00')) : null;
    const ready = t && l && choice.date && choice.part && account.current();
    $('#b-summary').innerHTML = `
      <figure><img src="${photo(t.photo)}" alt="" /></figure>
      <p class="eyebrow">${S('yourRequest')}</p>
      <h2 class="card-title">${esc(L(t.name))}</h2>
      <dl class="facts">
        <div><dt>${S('stepPlace')}</dt><dd>${l ? esc(l.city) : '—'}</dd></div>
        <div><dt>${S('stepDay')}</dt><dd>${date ? `${esc(date)}${choice.part ? `, ${partText(choice.part).toLowerCase()}` : ''}` : '—'}</dd></div>
        <div><dt>${S('duration')}</dt><dd>${S('minutes', { m: t.minutes })}</dd></div>
        <div><dt>${S('price')}</dt><dd>${priceLine(t)}</dd></div>
      </dl>
      <button class="btn btn-solid" type="button" data-submit ${ready ? '' : 'disabled'}>${S('requestBooking')}</button>
      <p class="fine">${ready ? S('confirmLater') : S('fillAll')}</p>`;
  };

  /** Everything, again: on a new language, and when Huidly's rules came in or changed ('pure:huidly'). */
  const drawAll = () => {
    if (!document.contains(box)) return; // the request was sent; the thank-you stays
    const now = JSON.stringify(data.booking);
    if (now !== rules) {
      rules = now;
      cache.clear();
    }
    if (drawClosed()) return;
    settle();
    drawNotices();
    drawTreatments();
    drawPlaces();
    drawDays();
    drawYou();
    drawSummary();
  };

  box.addEventListener('change', (e) => {
    const { name, value } = e.target;
    if (e.target.id === 'b-treat') {
      choice.treatment = value;
      settle();
      $('#b-treat-note').textContent = value === 'consult' ? S('intakeNote') : S('notSureNote');
      drawPlaces();
      drawDays();
    }
    if (name === 'location') {
      choice.location = value;
      drawDays();
    }
    if (name === 'date') {
      choice.date = value;
      drawDays();
    }
    if (name === 'part') choice.part = value;
    if (e.target.id === 'b-treat' || ['location', 'date', 'part'].includes(name)) track('booking_step', { step: e.target.id === 'b-treat' ? 'treatment' : name, value });
    drawSummary();
  });

  $('#b-summary').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-submit]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    $('#b-error').hidden = true;
    try {
      const note = $('#b-note').value.trim();
      await api.requestAppointment({ treatment: choice.treatment, location: choice.location, date: choice.date, part: choice.part, ...(note ? { note } : {}) });
      track('generate_lead', { lead_type: 'appointment_request', treatment: choice.treatment, location: choice.location, day_part: choice.part, value: byId[choice.treatment]?.priceFrom ?? 0, currency: 'EUR' });
      done();
    } catch (err) {
      $('#b-error').textContent = errorText(err);
      $('#b-error').hidden = false;
      btn.disabled = false;
      if (err.code === 'date-invalid') {
        cache.clear();
        drawDays();
      }
      // Pure closed this treatment, clinic or online booking in the meantime: take Huidly's rules again and redraw.
      if (err.code === 'booking-closed') {
        cache.clear();
        refreshCatalog();
      }
    }
  });

  const done = () => {
    const t = byId[choice.treatment];
    $('#main').innerHTML = `
      <section class="flow-done">
        <figure class="unveil in"><img src="${img(`${t.photo}.webp`)}" alt="" /></figure>
        <div>
          <p class="eyebrow">${S('requestSent')}</p>
          <h1 class="title">${S('thanksBooking', { n: esc(account.current()?.name?.split(' ')[0] ?? '') })}</h1>
          <p class="lede">${S('bookingDoneText', { t: esc(L(t.name)), c: esc(loc().city) })}</p>
          <div class="hero-actions"><a class="btn btn-solid" href="${link('account/')}">${S('myPure')}</a><a class="btn btn-line" href="${link('')}">${S('backHome')}</a></div>
        </div>
      </section>`;
    scrollTo({ top: 0 });
  };

  settle();
  if (bookingOpen()) track('booking_start', { treatment: choice.treatment ?? '', location: choice.location ?? '' });
  onLang(drawAll);
  account.onChange(() => {
    if (!bookingOpen()) return;
    drawYou();
    drawSummary();
  });
  account.refresh();
}
