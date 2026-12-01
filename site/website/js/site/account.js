// Who is signed in on this browser: a client of Pure, signed in through Huidly with a code by e-mail.
// The token stays in this browser; the name and e-mail are kept next to it so the header can greet without a call.
// Her points and loyalty discount (Huidly's GET /me) are kept for this tab only, so the cart can show the discount;
// the account page and the checkout ask Huidly again. Without an answer there are no points at all, never made-up ones.
import { api, token } from './api.js';

const KEY = 'pure-web-me';
const LOYALTY_KEY = 'pure-web-loyalty';
const hooks = [];
const readLoyalty = () => {
  try {
    return JSON.parse(sessionStorage.getItem(LOYALTY_KEY) ?? 'null');
  } catch {
    return null;
  }
};
const keepLoyalty = (value) => {
  try {
    if (value) sessionStorage.setItem(LOYALTY_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(LOYALTY_KEY);
  } catch {
    /* private mode */
  }
};
/** Huidly's answer when it has the shape of a loyalty programme; null otherwise (no programme, or an older Huidly). */
const loyaltyOf = (v) =>
  v && typeof v === 'object' && Number.isFinite(v.points) && Number.isFinite(v.threshold) && Number.isFinite(v.discountPct) ? v : null;
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};
const write = (me) => {
  if (!me) keepLoyalty(null);
  try {
    if (me) localStorage.setItem(KEY, JSON.stringify(me));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
  hooks.forEach((fn) => fn(me));
};

export const account = {
  current() {
    return token.get() ? read() : null;
  },
  /** After the code was right: keep the token and who it is. */
  signedIn(t, client) {
    token.set(t);
    write(client);
    // Her points come with /me; the sign-in answer does not carry them.
    this.refresh();
  },
  update(client) {
    write({ ...read(), ...client });
  },
  async refresh() {
    if (!token.get()) return null;
    try {
      const res = await api.me();
      keepLoyalty(loyaltyOf(res?.loyalty));
      write(res.me);
      return res.me;
    } catch (e) {
      if (e.status === 401) write(null);
      return read();
    }
  },
  /** Ends the account with Pure (Huidly removes the profile; orders and confirmed appointments stay with the clinic). */
  async remove() {
    await api.deleteMe();
    token.set(null);
    write(null);
  },
  /** Her points and discount as Huidly last said this visit: { points, threshold, discountPct, pointsPerEuro, discount, toGo, since }, or null. */
  loyalty() {
    return token.get() ? loyaltyOf(readLoyalty()) : null;
  },
  /**
   * What her loyalty discount takes off products worth `products` euros: { pct, amount } or null. Only a preview: Huidly
   * works out the order's real discount and total itself.
   */
  discountOn(products) {
    const l = this.loyalty();
    if (!l?.discount || !(l.discountPct > 0) || !(products > 0)) return null;
    return { pct: l.discountPct, amount: Math.round(products * l.discountPct) / 100 };
  },
  async signOut() {
    await api.logout();
    token.set(null);
    write(null);
  },
  onChange(fn) {
    hooks.push(fn);
  },
};
