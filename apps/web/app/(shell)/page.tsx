import { t } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import EventsBoard from '@/components/EventsBoard';
import { boardEvents, listEventTypes } from '@/server/events/views';

/** Home page = Events dashboard (owner, 2026-12-08): a board by stage and a list. */
export default async function HomePage() {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.view')) {
    return (
      <section className="card">
        <h2>{t('home.welcome', { name: auth.user.fullName })}</h2>
        <p>{t('home.noModules')}</p>
      </section>
    );
  }
  const [events, types] = await Promise.all([boardEvents(auth), listEventTypes()]);
  return <EventsBoard events={events} types={types.map((x) => x.name)} canCreate={can(auth, 'events.manage')} />;
}
