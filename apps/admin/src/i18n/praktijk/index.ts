import type { Locale } from '@pure-clinics/shared';

import type { nl } from './nl';
import { shell as arShell } from './ar/shell';
import { webshopShell as arWebshop } from './ar/webshop';
import { shell as deShell } from './de/shell';
import { webshopShell as deWebshop } from './de/webshop';
import { shell as enShell } from './en/shell';
import { webshopShell as enWebshop } from './en/webshop';
import { shell as esShell } from './es/shell';
import { webshopShell as esWebshop } from './es/webshop';
import { shell as frShell } from './fr/shell';
import { webshopShell as frWebshop } from './fr/webshop';
import { shell as itShell } from './it/shell';
import { webshopShell as itWebshop } from './it/webshop';
import { shell as nlShell } from './nl/shell';
import { webshopShell as nlWebshop } from './nl/webshop';

/** The texts of Pure Praktijk, the practice module; merged into the panel's own dictionaries. */
export type PraktijkKey = keyof typeof nl;
export type PraktijkMessages = Record<PraktijkKey, string>;

/**
 * The module frame's words (the sidebar entry and its chip) are needed on every page, so they load with the panel.
 * Pure only: with the name and help of Webshop & voorraad (<lang>/webshop.ts) over Huidly's Voorraad & inkoop.
 */
export const PRAKTIJK_SHELL: Record<Locale, Partial<PraktijkMessages>> = {
  nl: { ...nlShell, ...nlWebshop },
  en: { ...enShell, ...enWebshop },
  es: { ...esShell, ...esWebshop },
  fr: { ...frShell, ...frWebshop },
  de: { ...deShell, ...deWebshop },
  it: { ...itShell, ...itWebshop },
  ar: { ...arShell, ...arWebshop },
};

/** The rest, about 3,000 texts per language, loads only when the module opens, one language at a time. */
const LOADERS: Record<Locale, () => Promise<PraktijkMessages>> = {
  nl: () => import('./nl').then((m) => m.nl),
  en: () => import('./en').then((m) => m.en),
  es: () => import('./es').then((m) => m.es),
  fr: () => import('./fr').then((m) => m.fr),
  de: () => import('./de').then((m) => m.de),
  it: () => import('./it').then((m) => m.it),
  ar: () => import('./ar').then((m) => m.ar),
};
export const loadPraktijkTexts = (locale: Locale) => LOADERS[locale]();
