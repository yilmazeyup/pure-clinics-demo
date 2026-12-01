import type { nl } from '../nl';
import { agenda } from './agenda';
import { berichten } from './berichten';
import { overzicht } from './overzicht';
import { details } from './details';
import { clienten } from './clienten';
import { declaraties } from './declaraties';
import { dossier } from './dossier';
import { facturen } from './facturen';
import { features } from './features';
import { instellingen } from './instellingen';
import { planner } from './planner';
import { portaal } from './portaal';
import { rapportages } from './rapportages';
import { shell } from './shell';
import { team } from './team';
import { voorraad } from './voorraad';
import { live } from './live';
// Pure only: the webshop part of Webshop & voorraad (webshop.ts); every other file here is Huidly's.
import { webshop, webshopShell } from './webshop';

/** Every text of Pure Praktijk in Spanish, the same keys as the Dutch source. */
export const es: Record<keyof typeof nl, string> = {
  ...shell,
  ...overzicht,
  ...details,
  ...features,
  ...agenda,
  ...planner,
  ...portaal,
  ...clienten,
  ...dossier,
  ...facturen,
  ...declaraties,
  ...voorraad,
  ...berichten,
  ...rapportages,
  ...team,
  ...instellingen,
  ...live,
  ...webshopShell,
  ...webshop,
};
