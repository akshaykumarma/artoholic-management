import { t } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import EventForm from '@/components/EventForm';
import { DETAILS_EDITABLE, getEvent } from '@/server/events/events';
import { eventFormOptions } from '../../load-options';

export const dynamic = 'force-dynamic';

/** Admins edit the event details at any stage until it is closed (owner, 2026-12-08). Items are on /items. */
export default async function EditEventPage({ params }: { params: { id: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.manage')) return <Forbidden />;
  const event = await getEvent(auth, params.id).catch(() => null);
  if (!event) return <Forbidden />;
  if (!(DETAILS_EDITABLE as readonly string[]).includes(event.status)) {
    return <section className="card"><p>{t('error.EVENT_STATE')}</p></section>;
  }
  return <EventForm event={event} mode="details" {...await eventFormOptions()} />;
}
