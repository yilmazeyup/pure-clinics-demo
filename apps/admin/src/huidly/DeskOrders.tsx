import { useEffect, useState } from 'react';

import { loadPraktijk, useI18n } from '../i18n';
import { ShopOrders } from '../praktijk/live/ShopOrders';
import '../praktijk/praktijk.css';

/**
 * The front desk's part of this admin: the webshop orders, to hand over what is collected at the clinic and take the
 * money for it. With Kliniek's texts in the chosen language (they load first).
 */
export function DeskOrders() {
  const { locale } = useI18n();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void loadPraktijk(locale).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [locale]);
  return ready ? (
    <div className="pk">
      <ShopOrders ordersOnly />
    </div>
  ) : (
    <div className="pk-loading" aria-busy="true" />
  );
}
