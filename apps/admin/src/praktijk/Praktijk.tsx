import { useEffect, useRef } from 'react';

import { useI18n } from '../i18n';
// The module's base styles load before every screen's own, so a screen can refine a kit class.
import './praktijk.css';
import { PraktijkProvider, usePraktijk } from './context';
import { type ScreenId } from './nav';
import { StockScreen } from './screens/Stock';

// Pure only. Kliniek is Huidly's program now (huidly.com/app): of its screens only Voorraad stays in Pure's admin, as
// Webshop & voorraad (App.tsx sends a link to any other screen to Huidly, and `go` in context.tsx does the same). So
// this is Huidly's Praktijk.tsx (huidly app/src/praktijk/Praktijk.tsx) with that one screen: no other screens, no
// client file, no search and no side panel, since nothing on the stock screen opens them.

type Props = { now: Date; screen: ScreenId; feature?: string; onScreen: (screen: ScreenId) => void };

/** Webshop & voorraad: Kliniek's stock screen with the webshop of Pure's own site and app on top, for admins only. */
export function Praktijk({ now, screen, feature, onScreen }: Props) {
  return (
    <PraktijkProvider now={now} screen={screen} initialFeature={feature} onScreen={onScreen}>
      <Module />
    </PraktijkProvider>
  );
}

function Module() {
  const { t } = useI18n();
  const { target } = usePraktijk();
  const body = useRef<HTMLDivElement>(null);

  // A jump to a feature: wait for its element on the screen, bring it into view and let it glow for a moment.
  useEffect(() => {
    const id = target?.feature;
    if (!id) return;
    let tries = 0;
    let timer = 0;
    const find = () => {
      const el = body.current?.querySelector<HTMLElement>(`[data-feature~="${CSS.escape(id)}"]`);
      if (el && el.offsetParent !== null) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.remove('pk-flash');
        void el.offsetWidth;
        el.classList.add('pk-flash');
        timer = window.setTimeout(() => el.classList.remove('pk-flash'), 2600);
      } else if (tries++ < 75) {
        timer = window.setTimeout(find, 80);
      }
    };
    timer = window.setTimeout(find, 60);
    return () => window.clearTimeout(timer);
  }, [target?.at]);

  return (
    <div className="pk">
      <div ref={body} className="pk-body">
        <div data-screen="voorraad" className="pk-screen">
          <header className="pk-screen-head">
            <h2 className="pk-screen-title">{t('pk.screen.voorraad')}</h2>
            <p className="help">{t('pk.help.voorraad')}</p>
          </header>
          <StockScreen />
        </div>
      </div>
    </div>
  );
}
