import { t } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import EventForm from '@/components/EventForm';
import { ITEMS_EDITABLE, getEvent, isEventManagerOf } from '@/server/events/events';
import { getPool } from '@/db/client';
import { eventFormOptions } from '../../load-options';

export const dynamic = 'force-dynamic';

/** The event's Event and Store Managers edit its items until dispatch (owner, 2026-12-08). */
export default async function EventItemsPage({ params }: { params: { id: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.view')) return <Forbidden />;
  const event = await getEvent(auth, params.id).catch(() => null);
  if (!event || !(await isEventManagerOf(getPool(), auth, event.id))) return <Forbidden />;
  if (!(ITEMS_EDITABLE as readonly string[]).includes(event.status)) {
    return <section className="card"><p>{t('error.EVENT_STATE')}</p></section>;
  }
  return <EventForm event={event} mode="items" {...await eventFormOptions()} />;
}
