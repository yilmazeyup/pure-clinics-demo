import { dateKey, startOfDay } from '@pure-clinics/shared';
import { useMemo, useState } from 'react';

import { useToast } from '../components/ui';
import { mailClient, type MailResult } from '../data/clientMail';
import { courseState, type Course } from '../data/courses';
import { sendReminders } from '../data/reminders';
import { useSharedValue } from '../data/sharedStore';
import { useI18n, type MessageKey } from '../i18n';
import { mailFrom, mailValues, realAddress, TEMPLATES_KEY, useBusinessMail, useClientOf, type TemplateEdits } from '../praktijk/data/messages';
import { useMailNotice } from '../praktijk/mailNotice';
import { useHuidlyTeam } from './client';

type Missed = { skip: MessageKey } | { result: MailResult | { error: unknown }; name: string };

/**
 * Herinner and Herinner allemaal, on the overview, the page of treatment plans and a team member's day. Connected to
 * Huidly, a reminder is a real e-mail, as on "Mijn dag" in Huidly (huidly app/src/account/StaffHome.tsx): the team's
 * "Tijd voor je volgende …" text (Kliniek › Berichten, the piece messages.templates) to the address on the client's
 * card, sent by Huidly in Pure's name (beheer/client-mail) once an admin switched client mail on in Kliniek ›
 * Instellingen, and noted in the piece mail.log. It counts as sent (the piece reminders) only once Huidly sent it.
 * Not connected (the demo on this computer), nothing leaves the building and the reminder stays in this browser.
 */
export function useRemind(courses: Course[], now: Date) {
  const { t } = useI18n();
  const toast = useToast();
  const notice = useMailNotice();
  const team = useHuidlyTeam();
  const { zaak, link } = useBusinessMail();
  const dayKey = dateKey(now);
  const day = useMemo(() => startOfDay(now), [dayKey]);
  const clientOf = useClientOf(day);
  const edits = useSharedValue<TemplateEdits>(TEMPLATES_KEY);
  const [busy, setBusy] = useState<string[]>([]);

  const tell = (missed: Missed) => ('skip' in missed ? toast(t(missed.skip)) : notice(missed.result, missed.name));

  const remind = async (ids: string[]) => {
    if (busy.length) return;
    const open = courses.filter((c) => ids.includes(c.id) && !c.reminded && ['due', 'late'].includes(courseState(c, now)));
    if (!open.length) return;
    if (!team) {
      const picked = sendReminders(courses, ids, now);
      if (picked.length) toast(t('courses.toast', { n: picked.length }));
      return;
    }
    setBusy(open.map((c) => c.id));
    const sent: string[] = [];
    const missed: Missed[] = [];
    for (const c of open) {
      const client = clientOf.ofName(c.client, c.clinic);
      if (!client) missed.push({ skip: 'acc.follow.noFile' });
      else if (!client.flags.email) missed.push({ skip: 'acc.follow.noConsent' });
      else if (!realAddress(client.email)) missed.push({ skip: 'acc.follow.noAddress' });
      else {
        const mail = mailFrom('followUp', edits, zaak, mailValues(client, link, { start: c.due, treatment: c.treatment, specialist: c.specialist.name, clinic: c.clinic }));
        const result = await mailClient({ to: client.email, ...mail, kind: 'reminder', clientId: client.id }).catch((error: unknown) => ({ error }));
        if (result === 'sent') sent.push(c.id);
        else {
          missed.push({ result, name: `${client.first} ${client.last}` });
          // Client mail switched off, or Huidly says no more for now: the others would get the same answer.
          if (result === 'off' || result === 'demo' || (typeof result === 'object' && (result.error as { code?: string } | null)?.code === 'too-many')) break;
        }
      }
    }
    setBusy([]);
    if (sent.length) sendReminders(courses, sent, now);
    if (open.length === 1) {
      const client = clientOf.ofName(open[0].client, open[0].clinic);
      if (sent.length) notice('sent', client ? `${client.first} ${client.last}` : open[0].client);
      else tell(missed[0]);
    } else if (sent.length) toast(t('courses.sentCount', { n: sent.length, total: open.length }));
    else tell(missed[0]);
  };

  return { remind, busy };
}
