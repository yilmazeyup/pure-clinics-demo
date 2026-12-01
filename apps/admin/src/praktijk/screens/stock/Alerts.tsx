import { useEffect, useState } from 'react';

import { useAccount } from '../../../account/context';
import { useSharedStatus, useSharedValue } from '../../../data/sharedStore';
import { useI18n } from '../../../i18n';
import { usePraktijk } from '../../context';
import { isRealAddress, type StockAlertState } from '../../data/stock';
import { PkIcon } from '../../icons';
import { Card, Chip, Field, Toggle } from '../../kit';
import { useStock } from './common';

/**
 * Meldingen: when stock runs low, Huidly mails the admins (and one more address) once per product and clinic, and the
 * bell says it too. Huidly looks by itself every hour or every morning (api/src/functions/stockwatch.js, on the timer of
 * functions/clock.js). The choices are the piece "settings.stockAlerts" (admins only); what Huidly reported, "stock.alerts".
 */
export function Alerts() {
  const { t, dayMonth, clock } = useI18n();
  const { now, demo } = usePraktijk();
  const { account } = useAccount();
  const admin = account?.role === 'admin';
  // The demo accounts on this computer have no connection with Huidly: nothing is mailed, the bell still speaks.
  const local = useSharedStatus() === 'local';
  const state = useSharedValue<StockAlertState>('stock.alerts');
  const { alerts, setAlerts, suppliers } = useStock();
  const [extra, setExtra] = useState(alerts.extra);
  useEffect(() => setExtra(alerts.extra), [alerts.extra]);
  const extraOk = !extra.trim() || isRealAddress(extra);
  const auto = suppliers.filter((s) => alerts.auto.includes(s.id) && isRealAddress(s.email)).map((s) => s.name);
  const when = (ms: number) => `${dayMonth(new Date(ms), now)} ${clock(new Date(ms))}`;

  const saveExtra = () => {
    const next = extra.trim();
    if (!extraOk || next === alerts.extra) return;
    setAlerts({ extra: next });
    demo(t('pk.common.saved'));
  };

  return (
    <Card
      eyebrow={t('pk.voorraad.alerts.eyebrow')}
      title={t('pk.voorraad.alerts.title')}
      help={t('pk.voorraad.alerts.help')}
      actions={<Chip tone={alerts.on ? 'good' : 'warn'}>{t(alerts.on ? 'pk.voorraad.alerts.isOn' : 'pk.voorraad.alerts.isOff')}</Chip>}
    >
      {admin ? (
        <>
          <Toggle
            checked={alerts.on}
            onChange={(on) => {
              setAlerts({ on });
              demo(t(on ? 'pk.voorraad.alerts.onToast' : 'pk.voorraad.alerts.offToast'));
            }}
            label={t('pk.voorraad.alerts.switch')}
          />
          <div className="pk-form pk-st-alerts">
            <Field label={t('pk.voorraad.alerts.extra')} hint={extraOk ? t('pk.voorraad.alerts.extraHint') : t('pk.voorraad.alerts.extraBad')}>
              <input
                className="pk-input"
                type="email"
                value={extra}
                aria-invalid={!extraOk}
                onChange={(e) => setExtra(e.target.value)}
                onBlur={saveExtra}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveExtra();
                }}
              />
            </Field>
            <Field label={t('pk.voorraad.alerts.every')}>
              <select className="pk-input" value={alerts.every} onChange={(e) => setAlerts({ every: e.target.value === 'day' ? 'day' : 'hour' })}>
                <option value="hour">{t('pk.voorraad.alerts.every.hour')}</option>
                <option value="day">{t('pk.voorraad.alerts.every.day')}</option>
              </select>
            </Field>
          </div>
        </>
      ) : (
        <p className="pk-small pk-muted">{t('pk.voorraad.alerts.adminOnly')}</p>
      )}

      <ul className="pk-list pk-st-alert-facts">
        <li>
          <PkIcon name="mail" size={16} />
          <span>{t('pk.voorraad.alerts.who')}</span>
        </li>
        <li>
          <PkIcon name="bell" size={16} />
          <span>{t('pk.voorraad.alerts.bell')}</span>
        </li>
        <li>
          <PkIcon name="truck" size={16} />
          <span>{auto.length ? t('pk.voorraad.alerts.autoOn', { names: auto.join(', ') }) : t('pk.voorraad.alerts.autoOff')}</span>
        </li>
        <li>
          <PkIcon name="sms" size={16} />
          <span>{t('pk.voorraad.alerts.sms')}</span>
          <Chip tone="outline">{t('pk.voorraad.alerts.later')}</Chip>
        </li>
      </ul>

      {local ? (
        <p className="pk-small pk-muted">{t('pk.voorraad.alerts.demo')}</p>
      ) : (
        <p className="pk-small pk-muted">
          {state?.checkedAt
            ? t('pk.voorraad.alerts.checked', { when: when(state.checkedAt), n: Object.keys(state.items ?? {}).length })
            : t('pk.voorraad.alerts.notYet')}
          {state?.last ? ` ${t('pk.voorraad.alerts.last', { when: when(state.last.at) })}` : ''}
        </p>
      )}
    </Card>
  );
}
