import { lazy, Suspense } from 'react';

import { CardHead } from '../components/ui';
import { Accent, useI18n } from '../i18n';
import { disconnect, useHuidlyDesk, useHuidlyTeam } from './client';

/** The front desk's orders, with Kliniek's code and texts: loaded only for her. */
const DeskOrders = lazy(() => import('./DeskOrders').then((m) => ({ default: m.DeskOrders })));

/**
 * In place of the admin's screens when this computer is connected to Huidly as a team member (role staff): those
 * screens show revenue, orders and amounts, which are for the admin only (Neslihan, 2 Dec 2026). She signs out to pick
 * her own account (her day), or ends the connection. The front desk is the one at the till (Eyüp, 2 Dec 2026): she
 * also gets the webshop orders, to hand over what is collected at the clinic and take the money for it.
 */
export function HuidlyTeamOnly({ onSignOut }: { onSignOut: () => void }) {
  const { t } = useI18n();
  const team = useHuidlyTeam();
  const desk = useHuidlyDesk();
  if (!team) return null;
  return (
    <div className={desk ? 'acc-desk' : 'acc-page'}>
      <section className="card acc-card rise">
        <CardHead eyebrow={t('hy.eyebrow')} title={<Accent text={t(desk ? 'hy.desk.title' : 'hy.teamOnly.title')} />} />
        <p className="help">{t(desk ? 'hy.desk.help' : 'hy.teamOnly.help', { name: team.name || team.email })}</p>
        <div className="acc-team-only">
          <button className="btn btn-primary" type="button" onClick={onSignOut}>
            {t('acc.signout')}
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => void disconnect()}>
            {t('hy.disconnect')}
          </button>
        </div>
      </section>
      {desk ? (
        <Suspense fallback={<div className="pk-loading" aria-busy="true" />}>
          <DeskOrders />
        </Suspense>
      ) : null}
    </div>
  );
}
