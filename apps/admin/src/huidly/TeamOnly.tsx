import { CardHead } from '../components/ui';
import { Accent, useI18n } from '../i18n';
import { disconnect, useHuidlyTeam } from './client';

/**
 * In place of the admin's screens when this computer is connected to Huidly as a team member (role staff): those
 * screens show revenue, orders and amounts, which are for the admin only (Neslihan, 2 Dec 2026). She signs out to pick
 * her own account (her day), or ends the connection.
 */
export function HuidlyTeamOnly({ onSignOut }: { onSignOut: () => void }) {
  const { t } = useI18n();
  const team = useHuidlyTeam();
  if (!team) return null;
  return (
    <div className="acc-page">
      <section className="card acc-card rise">
        <CardHead eyebrow={t('hy.eyebrow')} title={<Accent text={t('hy.teamOnly.title')} />} />
        <p className="help">{t('hy.teamOnly.help', { name: team.name || team.email })}</p>
        <div className="acc-team-only">
          <button className="btn btn-primary" type="button" onClick={onSignOut}>
            {t('acc.signout')}
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => void disconnect()}>
            {t('hy.disconnect')}
          </button>
        </div>
      </section>
    </div>
  );
}
