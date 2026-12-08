import Link from 'next/link';
import { t } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import HistoryTimeline from '@/components/HistoryTimeline';
import { getEvent } from '@/server/events/events';
import { eventHistory } from '@/server/events/history';

export const dynamic = 'force-dynamic';

/**
 * Full event history for everyone who can see the event (owner, 2026-12-08). Every WhatsApp/email message keeps
 * its full text here (owner rule); one-time codes never appear in event messages.
 */
export default async function ActivityPage({ params }: { params: { id: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.view')) return <Forbidden />;
  const e = await getEvent(auth, params.id).catch(() => null);
  if (!e) return <Forbidden />;
  const entries = await eventHistory(auth, params.id);
  return (
    <section className="card">
      <p><Link href={`/events/${e.id}`}>{`← ${e.number}${e.name ? ` · ${e.name}` : ''}`}</Link></p>
      <h1 className="page-title">{t('hist.title')}</h1>
      <HistoryTimeline entries={entries} />
    </section>
  );
}
