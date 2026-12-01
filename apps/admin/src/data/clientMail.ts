import { huidlyAction, refreshShared, sharedGet, sharedSet, useSharedValue } from './sharedStore';

// Mail from the business to one of its own clients: an appointment confirmation, the intake form, a payment reminder,
// the aftercare mail, an invitation to the business's app, a message. Huidly sends it in the business's name
// (api/src/functions/clientmail.js) once an admin switched client mail on in Kliniek › Instellingen; until then, and
// for the demo accounts on this computer, nothing leaves the building. Every mail sent is noted in the piece "mail.log",
// which a client's file shows as the messages she was sent.

export type MailKind = 'appointment' | 'intake' | 'invoice' | 'reminder' | 'payment' | 'aftercare' | 'invite' | 'message';
export type MailLogEntry = { id: string; at: string; to: string; subject: string; kind: MailKind; clientId?: string; by: string };

/** What happened: sent, client mail is switched off for this business, or a demo account (nothing leaves). */
export type MailResult = 'sent' | 'off' | 'demo';

export const CLIENT_MAIL_KEY = 'settings.clientMail';
export const MAIL_LOG_KEY = 'mail.log';

/** Whether this business sends mail to its clients (an admin switches it on in Instellingen). */
export const useClientMailOn = () => useSharedValue<{ on?: boolean }>(CLIENT_MAIL_KEY)?.on === true;
/** Switches client mail on or off; only admins may (the API refuses others). */
export const setClientMail = (on: boolean) => sharedSet(CLIENT_MAIL_KEY, { ...(sharedGet<{ on?: boolean }>(CLIENT_MAIL_KEY) ?? {}), on });

/** The mails the business sent, newest first. */
export const useMailLog = (): MailLogEntry[] => useSharedValue<MailLogEntry[]>(MAIL_LOG_KEY) ?? [];

/** Addresses that never get mail: the built-in example clients have them. */
export const isExampleAddress = (to: string) => /@([a-z0-9-]+\.)*(example|test|invalid|localhost)(\.[a-z]+)?$/i.test(to.trim());

/**
 * Sends a mail to a client. Throws an Error with `code` ('email-invalid', 'email-example', 'too-many', …) when Huidly
 * refuses it. Huidly notes the sent mail in the log, which this screen then takes in.
 */
export async function mailClient(m: { to: string; subject: string; body: string; kind: MailKind; clientId?: string }): Promise<MailResult> {
  const answer = await huidlyAction<{ sent: boolean; disabled?: boolean; entry?: MailLogEntry }>('client-mail', m);
  if ('demo' in answer) return 'demo';
  if (answer.disabled) return 'off';
  refreshShared();
  return 'sent';
}

/** Mails an invoice (its PDF made by Huidly) to a client; same answers as mailClient. */
export async function mailInvoice(number: string, to: string, clientId?: string): Promise<MailResult> {
  const answer = await huidlyAction<{ sent: boolean; disabled?: boolean; entry?: MailLogEntry }>(`invoices/${encodeURIComponent(number)}/mail`, { to, clientId });
  if ('demo' in answer) return 'demo';
  if (answer.disabled) return 'off';
  refreshShared();
  return 'sent';
}
