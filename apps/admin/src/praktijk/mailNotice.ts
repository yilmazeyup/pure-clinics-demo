import { useCallback } from 'react';

import { useToast } from '../components/ui';
import type { MailResult } from '../data/clientMail';
import { useI18n } from '../i18n';

/**
 * What every screen says after mailing a client: sent (to whom), client mail still off, a demo account (nothing leaves),
 * or why Huidly refused it. Returns true when the mail really went out.
 */
export function useMailNotice() {
  const { t } = useI18n();
  const toast = useToast();
  return useCallback(
    (result: MailResult | { error: unknown }, to = ''): boolean => {
      if (result === 'sent') {
        toast(t('pk.common.mail.sent', { to }));
        return true;
      }
      if (result === 'off') toast(t('pk.common.mail.off'));
      else if (result === 'demo') toast(t('pk.common.demoSent'));
      else {
        const code = (result.error as { code?: string } | null)?.code ?? '';
        toast(
          t(
            code === 'email-example'
              ? 'pk.common.mail.example'
              : code === 'email-invalid'
                ? 'pk.common.mail.invalid'
                : code === 'too-many'
                  ? 'pk.common.mail.tooMany'
                  : 'pk.common.mail.failed',
          ),
        );
      }
      return false;
    },
    [t, toast],
  );
}
