// What every page of the Pure Clinics website shares: language, palette, the clinic's data, links and small helpers.
// Since 27 Nov 2026 the site is many pages instead of one long one; each page folder loads ../js/app.js.
import { LANGS, STRINGS } from '../i18n.js';
import '../../../lang.js';
import { PAGE_STRINGS } from '../i18n-pages.js';
import { API } from './api.js';
import { STATIC_TREATMENTS } from './static-pages.js';

/** The website's root folder (…/website/), whatever page we are on. */
export const BASE = new URL('../../', import.meta.url).href;

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const root = document.documentElement;
export const params = new URLSearchParams(location.search);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function box(kind) {
  return {
    get(k) {
      try {
        return globalThis[kind].getItem(k);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        globalThis[kind].setItem(k, v);
      } catch {
        /* private mode */
      }
    },
    remove(k) {
      try {
        globalThis[kind].removeItem(k);
      } catch {
        /* private mode */
      }
    },
  };
}
export const store = box('localStorage');
export const session = box('sessionStorage');

/* ---------- Palette and language ---------- */

export const STUDIES = ['creme', 'karamel', 'walnoot'];
export const HERO = { creme: 'c-web81-hero', karamel: 'c-mature-hero', walnoot: 'c-up-hero' };
export const THEME = { creme: '#f7f3ec', karamel: '#f3ece2', walnoot: '#f6f1ea' };
const pickFrom = (list, ...values) => values.find((v) => list.includes(v)) ?? list[0];
// The third palette was Bordeaux until 23 Nov 2026; old links and stored choices open Walnoot.
const renamed = (v) => (v === 'bordeaux' ? 'walnoot' : v);

// Pure chose cream with walnut (Neslihan, Nov 2026): the palette panel is gone and the site always opens in Crème.
// ?studie=karamel|walnoot still shows the other studies for comparison, without remembering it.
export const state = {
  study: pickFrom(STUDIES, renamed(params.get('studie')), 'creme'),
  // A ?lang= link, the visitor's own choice (here or on another Pure page, ../../lang.js), else Dutch.
  lang: pickFrom(LANGS, params.get('lang'), store.get('pure-web-lang'), window.PureLang?.pick(LANGS)),
};
root.dataset.study = state.study;

// What the texts may name without the page passing it, always as Huidly has it now: {phone}, {email} and the minutes of
// the intake ({im}). A page can still pass its own value (a link, say) under the same name.
const HUIDLY_VARS = {
  phone: () => phoneText(),
  email: () => data.clinic.email,
  im: () => String(byId.consult?.minutes ?? 30),
};
export const S = (key, vars = {}) => {
  const l = state.lang;
  let s = PAGE_STRINGS[l]?.[key] ?? STRINGS[l]?.[key] ?? PAGE_STRINGS.nl[key] ?? STRINGS.nl[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  if (s.includes('{')) for (const [k, fn] of Object.entries(HUIDLY_VARS)) if (s.includes(`{${k}}`)) s = s.replaceAll(`{${k}}`, fn());
  return s;
};
export const L = (text) => (text ? (text[state.lang] ?? text.nl ?? '') : '');
export const LOCALE = { nl: 'nl-NL', en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', ar: 'ar-u-nu-latn' };
export const money = (n) =>
  new Intl.NumberFormat(LOCALE[state.lang], { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n);
export const priceLine = (t) => (t.priceFrom === 0 ? S('free') : S('from', { p: money(t.priceFrom) }));
export const arrow = () => (state.lang === 'ar' ? '←' : '→');

/* ---------- Links and pictures ---------- */

/** A page of the site, e.g. link('behandeling/', { id: 'laser' }). */
export function link(path = '', query = {}) {
  const u = new URL(path, BASE);
  for (const [k, v] of Object.entries(query)) if (v != null && v !== '') u.searchParams.set(k, v);
  return u.pathname + u.search + u.hash;
}
// A treatment with its own page (behandeling/<id>/, made by scripts/website-pages.mjs) is linked there, so search
// engines see one address per treatment; one that only Huidly knows yet opens the shared page.
export const treatmentLink = (id) => (STATIC_TREATMENTS.includes(id) ? link(`behandeling/${id}/`) : link('behandeling/', { id }));
export const productLink = (id) => link('product/', { id });
export const bookLink = (id = 'consult') => link('afspraak/', { behandeling: id });
export const img = (path) => BASE + 'img/' + path;
export const photo = (key, small = true) => img(`${key}${small ? '-s' : ''}.webp`);

/* ---------- Huidly: what Pure keeps in its program, read once every few minutes per visit ---------- */

// Huidly (docs/customer-api.md in the huidly repository) owns the prices, minutes, opening hours, addresses, phone and
// e-mail, which treatments and clinics can be booked online, the booking rules, the laser zones and packages, the
// products' price and stock and the delivery fee. The site's own data/pure.json is only the fallback for when Huidly
// cannot be reached. An answer is kept in this tab's sessionStorage for five minutes (Huidly caches /catalog as long), so
// going from page to page costs no call; a stale copy still beats the built-in data when the network fails.
const HUIDLY_FRESH = 5 * 60 * 1000;
const huidlyKey = (path) => `pure-huidly:${path}`;
const huidlyCalls = new Map();
function kept(path) {
  try {
    const v = JSON.parse(session.get(huidlyKey(path)) ?? 'null');
    return v && typeof v.at === 'number' ? v : null;
  } catch {
    return null;
  }
}
/** Huidly's answer to GET <path> (no token), or null; from this visit's copy while it is fresh. */
export function huidly(path) {
  const copy = kept(path);
  if (copy && Date.now() - copy.at < HUIDLY_FRESH) return Promise.resolve(copy.body);
  if (!huidlyCalls.has(path)) {
    const keep = (body) => {
      session.set(huidlyKey(path), JSON.stringify({ at: Date.now(), body }));
      return body;
    };
    huidlyCalls.set(
      path,
      fetch(`${API.base}/${path}`, { credentials: 'omit', headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json().then(keep) : r.status === 404 ? keep(null) : Promise.reject(new Error(`http-${r.status}`))))
        .catch(() => copy?.body ?? null),
    );
  }
  return huidlyCalls.get(path);
}
/** Forgets the copy, so the next call asks Huidly again (after Huidly said a rule changed, e.g. booking-closed). */
export function forgetHuidly(path) {
  session.remove(huidlyKey(path));
  huidlyCalls.delete(path);
}

/* ---------- The clinic's data ---------- */

const json = (path) => fetch(BASE + path).then((r) => r.json());
const PAGE = document.body.dataset.page;
// Products are only asked for where they show: the shop, a product, a treatment's products, checkout, or a cart with
// products in it (the cart drawer shows their prices on every page).
const wantProducts = ['shop', 'product', 'treatment', 'checkout'].includes(PAGE) || /"kind":"product"/.test(store.get('pure-web-cart') ?? '');
const catalogCall = huidly('catalog');
const productsCall = wantProducts ? huidly('products') : Promise.resolve(null);
export const [data, acties] = await Promise.all([json('data/pure.json'), json('data/acties.json')]);
export const treatments = data.treatments;
export const byId = Object.fromEntries(treatments.map((t) => [t.id, t]));
export const productById = Object.fromEntries(data.products.map((p) => [p.id, p]));
export const nameOf = (id) => (byId[id] ? L(byId[id].name) : id);

/** Huidly's defaults for online booking (Kliniek › Online boeken), used until /catalog says otherwise. */
const BOOKING_DEFAULTS = { open: true, closedTreatments: [], closedLocations: [], closedSpecialists: [], minHours: 0, maxDays: 112, cancel: { allowed: true, hoursBefore: 24 } };
data.booking = structuredClone(BOOKING_DEFAULTS);
data.delivery = null; // without Huidly's fee the shop only offers picking up
data.dayParts = [
  { id: 'morning', from: 0, to: 12 },
  { id: 'afternoon', from: 12, to: 17 },
  { id: 'evening', from: 17, to: 24 },
];
data.fromHuidly = false;

/** "09:30" → 9.5 (the site's own data writes hours as numbers). */
const toHour = (v) => (typeof v === 'number' ? v : /^\d{1,2}:\d{2}$/.test(v ?? '') ? +v.split(':')[0] + +v.split(':')[1] / 60 : null);
function hoursOf(h) {
  const out = {};
  for (let d = 0; d < 7; d++) {
    const x = h?.[d] ?? h?.[String(d)];
    const open = toHour(x?.open);
    const close = toHour(x?.close);
    out[d] = x && open != null && close != null && close > open ? { open, close } : null;
  }
  return out;
}
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** Lays Huidly's /catalog over the built-in data; what Huidly does not say stays as it was. */
function applyCatalog(c) {
  if (!c || typeof c !== 'object') return false;
  const b = c.business ?? {};
  if (b.phone) data.clinic.phone = b.phone;
  if (b.email) data.clinic.email = b.email;
  if (Array.isArray(c.locations) && c.locations.some((l) => l?.id)) {
    const before = Object.fromEntries(data.locations.map((l) => [l.id, l]));
    const now = c.locations
      .filter((l) => l?.id)
      .map((l) => {
        const was = before[l.id] ?? {};
        return { ...was, id: l.id, city: l.city || was.city || l.id, address: l.address || was.address || '', phone: l.phone || was.phone || data.clinic.phone, hours: l.hours ? hoursOf(l.hours) : (was.hours ?? hoursOf(null)) };
      });
    data.locations.splice(0, data.locations.length, ...now);
  }
  if (Array.isArray(c.treatments) && c.treatments.length) {
    const listed = new Set();
    for (const h of c.treatments) {
      const t = byId[h?.id];
      if (!t) continue;
      listed.add(t.id);
      if (num(h.priceFrom)) t.priceFrom = h.priceFrom;
      if (num(h.minutes) && h.minutes > 0) t.minutes = h.minutes;
      if (typeof h.insurable === 'boolean') t.insurable = h.insurable;
      if (Array.isArray(h.locations)) t.locations = list(h.locations);
    }
    // A treatment Huidly does not know cannot be asked for (it would answer treatment-unknown).
    for (const t of treatments) t.online = listed.has(t.id);
  }
  if (Array.isArray(c.laserZones)) {
    const zones = Object.fromEntries(data.laserZones.map((z) => [z.id, z]));
    for (const z of c.laserZones) {
      if (!z?.id || !num(z.price)) continue;
      if (zones[z.id]) zones[z.id].price = z.price;
      else data.laserZones.push({ id: z.id, name: z.name ?? { nl: z.id }, price: z.price });
    }
  }
  if (Array.isArray(c.deals)) {
    const deals = c.deals.filter((d) => d?.id && num(d.price) && d.zones).map((d) => ({ id: d.id, group: d.group, zones: d.zones, price: d.price, was: num(d.was) ? d.was : null }));
    data.deals.splice(0, data.deals.length, ...deals);
  }
  if (Array.isArray(c.dayParts) && c.dayParts.length) {
    const parts = c.dayParts.map((p) => ({ id: p?.id, from: toHour(p?.from), to: toHour(p?.to) })).filter((p) => p.id && p.from != null && p.to != null);
    if (parts.length) data.dayParts = parts;
  }
  if (c.booking && typeof c.booking === 'object') {
    const k = c.booking;
    data.booking = {
      open: k.open !== false,
      closedTreatments: list(k.closedTreatments),
      closedLocations: list(k.closedLocations),
      closedSpecialists: list(k.closedSpecialists),
      minHours: num(k.minHours) ? k.minHours : BOOKING_DEFAULTS.minHours,
      maxDays: num(k.maxDays) ? k.maxDays : BOOKING_DEFAULTS.maxDays,
      cancel: { allowed: k.cancel?.allowed !== false, hoursBefore: num(k.cancel?.hoursBefore) ? k.cancel.hoursBefore : BOOKING_DEFAULTS.cancel.hoursBefore },
    };
  }
  if (c.delivery && num(c.delivery.fee)) data.delivery = { fee: c.delivery.fee, days: num(c.delivery.days) ? c.delivery.days : null, countries: list(c.delivery.countries) };
  data.fromHuidly = true;
  return true;
}

/** Lays Huidly's /products over the shop: price, stock, whether it can be ordered, and products the site does not know yet. */
function applyProducts(r) {
  if (!Array.isArray(r?.products)) return false;
  const listed = new Set();
  for (const h of r.products) {
    if (!h?.id) continue;
    listed.add(h.id);
    let p = productById[h.id];
    if (!p) {
      // Sold in Huidly but not described on the site yet: shown with Huidly's own name and text.
      p = { id: h.id, brand: h.brand, name: h.name ?? { nl: h.id }, description: h.description ?? { nl: '' }, category: h.category ?? 'face', after: list(h.afterTreatments), price: 0 };
      data.products.push(p);
      productById[h.id] = p;
    }
    if (num(h.price)) p.price = h.price;
    if (num(h.stock)) p.stock = h.stock;
    if (typeof h.image === 'string') p.image = h.image;
    p.available = h.available !== false && !(num(h.stock) && h.stock <= 0);
  }
  // Not in Huidly's shop: it cannot be ordered (Huidly would answer product-unknown).
  for (const p of data.products) if (!listed.has(p.id)) p.available = false;
  return true;
}

/** Sold out or taken off the shop (only known once Huidly answered; until then everything can be ordered). */
export const soldOut = (p) => p?.available === false;

// The first page of a visit waits a moment for Huidly so prices and hours show right away; the home page does not
// (its loader covers the wait). An answer that comes later is laid over all the same and the page redraws itself
// ('pure:huidly', see app.js). A copy from earlier in this visit is there at once.
const HUIDLY_WAIT = PAGE === 'home' ? 0 : 1200;
let lateHuidly = false;
const huidlyDone = Promise.all([catalogCall, productsCall]).then(([c, p]) => {
  const changed = applyCatalog(c) | applyProducts(p);
  if (lateHuidly && changed) document.dispatchEvent(new CustomEvent('pure:huidly'));
});
await Promise.race([huidlyDone, new Promise((r) => setTimeout(r, HUIDLY_WAIT))]);
lateHuidly = true;

/** Asks Huidly for /catalog again (e.g. after booking-closed) and redraws the page with what it says now. */
export async function refreshCatalog() {
  forgetHuidly('catalog');
  if (applyCatalog(await huidly('catalog'))) document.dispatchEvent(new CustomEvent('pure:huidly'));
}

/* ---------- Pure's contact, as Huidly has it ---------- */

/** "024 679 22 36" → "+31 24 679 22 36" for callers from abroad. */
export const intlPhone = (p) => {
  const s = String(p ?? '').trim();
  return /^0\d/.test(s) ? `+31 ${s.slice(1)}` : s;
};
/** Pure's phone number as the visitor should dial it: Dutch for Dutch, international otherwise. */
export const phoneText = (p = data.clinic.phone) => (state.lang === 'nl' ? p : intlPhone(p));
export const telHref = (p = data.clinic.phone) => `tel:${intlPhone(p).replace(/[^\d+]/g, '')}`;
export const phoneLink = (p = data.clinic.phone) => `<a href="${telHref(p)}" dir="ltr">${esc(phoneText(p))}</a>`;
export const emailLink = (e = data.clinic.email) => `<a href="mailto:${esc(e)}">${esc(e)}</a>`;

/* ---------- Online booking, as Pure sets it in Kliniek › Online boeken ---------- */

/** The clinics where a treatment can be asked for online (every open clinic when no treatment is given). */
export function placesFor(treatmentId) {
  const b = data.booking;
  if (!b.open) return [];
  const t = treatmentId ? byId[treatmentId] : null;
  return data.locations.filter((l) => !b.closedLocations.includes(l.id) && (!t?.locations || t.locations.includes(l.id)));
}
/** Can this treatment be asked for online somewhere? */
export const treatmentOnline = (id) => !!byId[id] && data.booking.open && byId[id].online !== false && !data.booking.closedTreatments.includes(id) && placesFor(id).length > 0;
/** Is there anything at all that can be booked online right now? */
export const bookingOpen = () => treatments.some((t) => treatmentOnline(t.id));

/** Campaigns that run today (each has a last day; the gift card offer runs until Pure says otherwise). */
export function activeCampaigns(now = new Date()) {
  return acties.campaigns.filter((c) => (!c.from || new Date(c.from) <= now) && (!c.until || now <= new Date(c.until)));
}
export const dealsFor = (treatmentId) =>
  activeCampaigns().flatMap((c) => (c.deals ?? []).filter((d) => d.treatment === treatmentId).map((d) => ({ campaign: c, deal: d })));
export const dealsForProduct = (productId) =>
  activeCampaigns().flatMap((c) => (c.deals ?? []).filter((d) => d.product === productId).map((d) => ({ campaign: c, deal: d })));

/**
 * Pure's campaigns and gift card offer come from Huidly, where Pure's team keeps them (Campagnes). The site starts with
 * its own copy (data/acties.json) so it never waits, then takes Huidly's when it answers. What the site reads is
 * described in docs/website-kampanyalar.md (pure-ivy).
 */
export async function refreshFromHuidly() {
  const [c, g] = await Promise.all([huidly('campaigns'), huidly('gift-cards')]);
  const before = JSON.stringify(acties);
  if (Array.isArray(c?.campaigns)) acties.campaigns = c.campaigns.map((x) => ({ ...x, deals: Array.isArray(x.deals) ? x.deals : [] }));
  if (Array.isArray(g?.giftCards)) {
    const cards = g.giftCards.map((x) => ({ id: x.id, price: x.price, value: x.value ?? x.price }));
    const best = cards.filter((x) => x.value > x.price).sort((a, b) => b.value - b.price - (a.value - a.price))[0];
    acties.giftcard = { active: !!best, amount: best?.price ?? 0, bonus: best ? best.value - best.price : 0, cards };
  }
  // Only a real difference redraws the page (the same answer, from this visit's copy, changes nothing).
  return JSON.stringify(acties) !== before;
}
export const untilLine = (c) =>
  S('until', { d: new Intl.DateTimeFormat(LOCALE[state.lang], { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' }).format(new Date(c.until)) });

/* ---------- Things that follow the language ---------- */

const langHooks = [];
/** Runs fn now and again whenever the visitor picks another language. */
export function onLang(fn) {
  langHooks.push(fn);
}
export function runLang() {
  for (const fn of langHooks) {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
  }
}

/* ---------- Words that rise line by line ---------- */

export function splitWords(el, className) {
  let i = 0;
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(' ');
            continue;
          }
          const outer = document.createElement('span');
          outer.className = className;
          if (className === 'wd') {
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            outer.append(inner);
          } else {
            outer.textContent = part;
          }
          frag.append(outer);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1) walk(child);
    }
  };
  walk(el);
}

/* ---------- Reveal on scroll ---------- */

const revealer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        revealer.unobserve(e.target);
      }
    }
  },
  { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
);
export function watch(scope = document) {
  $$('.rise, .lines, .unveil, .card', scope).forEach((el) => {
    if (el.classList.contains('in')) return;
    if (el.classList.contains('rise') && !el.style.getPropertyValue('--d')) {
      const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('rise'));
      el.style.setProperty('--d', `${Math.max(0, sibs.indexOf(el)) * 90}ms`);
    }
    revealer.observe(el);
  });
}

/* ---------- A carousel that pages, swipes and plays by itself ---------- */

export function carousel({ track, prev, next, dots, perView, auto }) {
  let index = 0;
  let timer;
  const count = () => track.children.length;
  const pages = () => Math.max(1, count() - perView() + 1);
  const go = (i) => {
    index = (i + pages()) % pages();
    const first = track.children[0];
    if (!first) return;
    const step = first.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || '20');
    track.style.transform = `translateX(${(root.dir === 'rtl' ? 1 : -1) * index * step}px)`;
    $$('button', dots).forEach((d, j) => d.setAttribute('aria-current', String(j === index)));
  };
  const drawDots = () => {
    dots.innerHTML = Array.from({ length: pages() }, (_, j) => `<button type="button" aria-label="${j + 1}"></button>`).join('');
    go(Math.min(index, pages() - 1));
  };
  prev.addEventListener('click', () => go(index - 1));
  next.addEventListener('click', () => go(index + 1));
  dots.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) go([...dots.children].indexOf(b));
  });
  const play = () => {
    clearInterval(timer);
    if (!REDUCED && auto) timer = setInterval(() => go(index + 1), auto);
  };
  const frame = track.parentElement;
  frame.addEventListener('pointerenter', () => clearInterval(timer));
  frame.addEventListener('pointerleave', play);
  frame.addEventListener('focusin', () => clearInterval(timer));
  let sx = null;
  frame.addEventListener('pointerdown', (e) => (sx = e.clientX));
  frame.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 40) go(index + ((dx < 0) !== (root.dir === 'rtl') ? 1 : -1));
    sx = null;
  });
  addEventListener('resize', drawDots);
  play();
  return { refresh: drawDots };
}

/* ---------- Cart (kept in this browser until the order is placed) ---------- */

const CART_KEY = 'pure-web-cart';
const cartHooks = [];
export const cart = {
  lines() {
    try {
      return JSON.parse(store.get(CART_KEY) ?? '[]');
    } catch {
      return [];
    }
  },
  save(lines) {
    store.set(CART_KEY, JSON.stringify(lines));
    cartHooks.forEach((fn) => fn(lines));
  },
  add(line) {
    const lines = this.lines();
    const same = lines.find(
      (l) => l.kind === line.kind && l.id === line.id && l.amount === line.amount && (l.to ?? '') === (line.to ?? '') && (l.message ?? '') === (line.message ?? ''),
    );
    if (same) same.qty = Math.min(this.maxQty(same), same.qty + (line.qty ?? 1));
    else lines.push({ ...line, qty: Math.min(this.maxQty(line), line.qty ?? 1) });
    this.save(lines);
    // For the statistics (site/track.js), if the visitor agreed to them
    const p = productById[line.id];
    document.dispatchEvent(
      new CustomEvent('pure:cart-add', {
        detail: { id: line.id, kind: line.kind, qty: line.qty ?? 1, price: this.price(line), name: line.kind === 'giftcard' ? `Cadeaubon ${line.amount}` : (p?.name?.nl ?? line.id) },
      }),
    );
  },
  setQty(i, qty) {
    const lines = this.lines();
    if (!lines[i]) return;
    if (qty <= 0) lines.splice(i, 1);
    else lines[i].qty = Math.min(this.maxQty(lines[i]), qty);
    this.save(lines);
  },
  clear() {
    this.save([]);
  },
  /** At most 10 of a kind per order (Huidly's rule), and never more of a product than Huidly still has. */
  maxQty(l) {
    const stock = l.kind === 'product' ? productById[l.id]?.stock : null;
    return Math.max(1, Math.min(10, typeof stock === 'number' ? stock : 10));
  },
  count() {
    return this.lines().reduce((n, l) => n + l.qty, 0);
  },
  /** Price of one line in euros: a product's shop price, or the amount of a gift card. */
  price(l) {
    return l.kind === 'giftcard' ? l.amount : (productById[l.id]?.price ?? 0);
  },
  total() {
    return this.lines().reduce((sum, l) => sum + this.price(l) * l.qty, 0);
  },
  onChange(fn) {
    cartHooks.push(fn);
  },
};
addEventListener('storage', (e) => e.key === CART_KEY && cartHooks.forEach((fn) => fn(cart.lines())));

/** The gift card offer as Huidly sells it (e.g. €15 on top of a €100 card; data/acties.json until Huidly answers). */
export const giftBonus = (amount) => (acties.giftcard.active && amount === acties.giftcard.amount ? acties.giftcard.bonus : 0);
/** What a gift card line adds on top: its value in the clinic minus what you pay. */
export const lineBonus = (l) => (l.kind !== 'giftcard' ? 0 : l.value != null ? l.value - l.amount : giftBonus(l.amount));
