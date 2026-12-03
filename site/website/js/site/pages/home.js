// Home: a short page that makes an impression and sends people on. The photo, the clinic in short, the brands we work
// with, "where do you want to work on", the pages of the site as an index, the gift card, close-ups, reviews, booking.
import { FINE, pointer, onFrame } from '../../fx/core.js';
import { startHeroGL } from '../../fx/gl.js';
import { $, HERO, L, REDUCED, S, acties, activeCampaigns, img, link, money, onLang, state, untilLine } from '../core.js';
import { brands, drift, effects, peek, reviews, ringCta, scan, statement, ticker } from '../parts.js';
import { showGiftNote } from '../shell.js';

let heroGL = null;
const heroImg = $('#hero-img');

export function start() {
  ticker();
  brands();
  statement();
  scan();
  drift();
  reviews();
  effects();
  ringCta();
  peek($('#discover'), '.disc-row');

  // The photo of the palette; it changes with the palette.
  heroImg.src = img(`close/${HERO[state.study]}.webp`);
  document.addEventListener('pure:study', (e) => {
    const src = img(`close/${HERO[e.detail]}.webp`);
    if (heroImg.src.endsWith(src)) return;
    heroImg.style.opacity = '0';
    setTimeout(() => {
      heroImg.src = src;
      heroImg.onload = () => {
        heroImg.style.opacity = '1';
        heroGL?.setImage(heroImg);
      };
    }, 300);
  });

  // A campaign that runs now gets a small chip in the hero, next to the Google score.
  const c = activeCampaigns()[0];
  const chip = $('#hero-deal');
  if (c && chip) {
    chip.hidden = false;
    chip.href = link('prijzen/', {}) + '#acties';
    onLang(() => (chip.innerHTML = `<b>${L(c.name)}</b><span>${untilLine(c)}</span><span class="arr">${state.lang === 'ar' ? '←' : '→'}</span>`));
  }
  // The gift card offer as Huidly sells it (/gift-cards, via refreshFromHuidly), or the card on its own.
  onLang(() => {
    const g = acties.giftcard;
    $('#gift-band-offer').textContent = g?.active && g.bonus ? S('giftOffer', { a: money(g.amount), b: money(g.bonus) }) : S('giftPlain');
  });
}

// The page shows itself at once: the counting loader that held it back is gone (3 Dec 2026: Google measured four
// seconds before the first words appeared on a phone). On a computer the photo then takes the light of the hour in
// Nijmegen (after Bruno Simon), once the page has loaded and the browser has time; phones keep the plain photo.
export async function after() {
  requestAnimationFrame(() => document.body.classList.add('loaded'));
  showGiftNote(2200);
  if (REDUCED || !FINE || innerWidth < 900) return;
  const startLight = async () => {
    heroGL = await startHeroGL($('#hero-gl'), heroImg, pointer, onFrame).catch(() => null);
    heroGL?.reveal();
  };
  const whenIdle = () => (window.requestIdleCallback ? requestIdleCallback(startLight, { timeout: 2500 }) : setTimeout(startLight, 600));
  if (document.readyState === 'complete') whenIdle();
  else addEventListener('load', whenIdle, { once: true });
}
