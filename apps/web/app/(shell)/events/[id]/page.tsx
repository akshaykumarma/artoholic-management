import Link from 'next/link';
import { formatDateTimeIST, formatPlainDate, formatQuantity, t, type EventDetail } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import { DETAILS_EDITABLE, ITEMS_EDITABLE, getEvent, isEventManagerOf } from '@/server/events/events';
import { eventHistory } from '@/server/events/history';
import { getPool } from '@/db/client';
import EventActions from './EventActions';
import LiveEventPanel from './LiveEventPanel';
import { getRounds } from '@/server/checklists/steps';
import { getLineTotals } from '@/server/events/closure';
import { eventFormOptions } from '../load-options';
import StatusPill from '@/components/StatusPill';
import HistoryTimeline from '@/components/HistoryTimeline';

export const dynamic = 'force-dynamic';

const when = (iso: string | null) => (iso ? formatDateTimeIST(iso).replace(/ IST$/, '') : '—');

function sourceText(s: EventDetail['lines'][number]['sources'][number], unit: string | null) {
  if (s.type === 'warehouse') return `${s.warehouseCode} · ${formatQuantity(s.qty, unit)} (${t('ev.reserved', { n: formatQuantity(s.reservedQty, unit) })})`;
  const from = s.eventName !== undefined
    ? t('ev.sourceEvent', { number: s.eventNumber ?? '', name: s.eventName || '—', ends: when(s.eventEndsAt ?? null), venue: s.eventVenue || '—' })
    : t('ev.fromEvent', { number: s.eventNumber ?? '' });
  return `${from} · ${formatQuantity(s.qty, unit)}`;
}

export default async function EventPage({ params }: { params: { id: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.view')) return <Forbidden />;
  const e = await getEvent(auth, params.id).catch(() => null);
  if (!e) return <Forbidden />;
  const isAdmin = can(auth, 'events.manage');
  const isManager = await isEventManagerOf(getPool(), auth, e.id);
  const canEditDetails = isAdmin && (DETAILS_EDITABLE as readonly string[]).includes(e.status);
  const canEditItems = isManager && (ITEMS_EDITABLE as readonly string[]).includes(e.status);
  const live = e.status !== 'draft' && e.status !== 'cancelled';
  const history = await eventHistory(auth, e.id, 8);
  const without = e.lines.filter((l) => e.linesWithoutStoreManager.includes(l.id)).map((l) => l.itemName);
  const opts = live && (isAdmin || isManager) ? await eventFormOptions() : null;
  return (
    <div className="event-page">
      {e.warnings.length ? (
        <section className="card alert-card" role="alert">
          <strong>{t('ev.banner', { n: e.warnings.length })}</strong>
          <ul>
            {e.warnings.map((w) => (
              <li key={w.id}>
                {t('ev.warningLine', { item: w.itemName, source: w.warehouseCode ?? e.lines.flatMap((l) => l.sources).find((s) => s.eventId === w.sourceEventId)?.eventNumber ?? '', short: formatQuantity(w.shortfallQty, null) })}
                {w.clashingEvents.length ? ` · ${t('ev.clashes', { events: w.clashingEvents.map((c) => c.number).join(', ') })}` : ''}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card event-hero">
        <p className="crumbs"><Link href="/">{t('module.home')}</Link>{' / '}<Link href="/events">{t('ev.title')}</Link></p>
        <div className="event-hero__top">
          <div>
            <h1>{`${e.name || e.number} · ${e.number}`}</h1>
            <p className="event-hero__meta"><StatusPill status={e.status} />{e.typeName ? <span>{e.typeName}</span> : null}<span>{t('ev.lineCount', { n: e.lines.length })}</span></p>
          </div>
          <EventActions id={e.id} status={e.status} isAdmin={isAdmin} canEditDetails={canEditDetails} canEditItems={canEditItems} />
        </div>
        {e.cancelledReason ? <p className="error">{t('ev.cancelled', { reason: e.cancelledReason })}</p> : null}
        <dl className="facts">
          <div><dt>{t('ev.facts.leave')}</dt><dd>{when(e.leaveWarehouseAt)}</dd></div>
          <div><dt>{t('ev.facts.start')}</dt><dd>{when(e.startsAt)}</dd></div>
          <div><dt>{t('ev.facts.return')}</dt><dd>{e.expectedReturnDate ? formatPlainDate(e.expectedReturnDate) : '—'}</dd></div>
          <div><dt>{t('ev.facts.venue')}</dt><dd>{[e.venueName, e.venueAddress].filter(Boolean).join(', ') || '—'}</dd></div>
          <div><dt>{t('ev.eventManagers')}</dt><dd className="chips">{e.eventManagers.length ? e.eventManagers.map((m) => <span key={m.id} className="chip">{m.fullName}</span>) : '—'}</dd></div>
          <div><dt>{t('ev.storeManagers')}</dt><dd className="chips">{e.storeManagers.length ? e.storeManagers.map((m) => <span key={m.id} className="chip">{m.fullName}</span>) : '—'}</dd></div>
        </dl>
        {e.notes ? <p className="notes">{e.notes}</p> : null}
        {e.suggestedStoreManagers.length ? <p className="muted">{t('ev.suggested', { names: e.suggestedStoreManagers.map((s) => `${s.fullName} (${s.warehouseCode})`).join(', ') })}</p> : null}
        {without.length && e.status !== 'cancelled' ? <p className="error">{t('ev.noStoreManager', { items: without.join(', ') })}</p> : null}
        {e.clashWarnings.map((c, i) => (
          <p key={i} className="error">{t('ev.clashedBy', { event: c.eventNumber, item: c.itemName, short: formatQuantity(c.shortfallQty, null) })}</p>
        ))}
      </section>

      <div className="event-grid">
        <div className="event-grid__main">
          <section className="card table-card">
            <div className="section-head">
              <h2>{t('ev.items')}</h2>
              {canEditItems ? <Link href={`/events/${e.id}/items`}>{t('ev.editItems')}</Link> : null}
            </div>
            {!isManager && (ITEMS_EDITABLE as readonly string[]).includes(e.status) ? <p className="hint">{t('ev.itemsOnlyManagers')}</p> : null}
            {e.lines.length === 0 ? <p className="muted">{t('ev.noItems')}</p> : (
              <table className="responsive">
                <thead><tr><th>{t('ev.item')}</th><th>{t('ev.qty')}</th><th>{t('ev.source')}</th></tr></thead>
                <tbody>
                  {e.lines.map((l) => (
                    <tr key={l.id}>
                      <td data-label={t('ev.item')}><Link href={`/inventory/items/${l.itemId}`}>{`${l.itemCode} · ${l.itemName}`}</Link></td>
                      <td data-label={t('ev.qty')}>{formatQuantity(l.plannedQty, l.unitCode)}</td>
                      <td data-label={t('ev.source')}>{l.sources.map((s, i) => <div key={i}>{sourceText(s, l.unitCode)}</div>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          {live ? (
            <LiveEventPanel eventId={e.id} rounds={await getRounds(auth, e.id)} totals={await getLineTotals(auth, e.id)} isAdmin={isAdmin}
              canAddItems={isManager} categories={opts?.categories ?? []} warehouses={opts?.warehouses ?? []} />
          ) : null}
        </div>
        <aside className="event-grid__side">
          <section className="card">
            <div className="section-head"><h2>{t('hist.title')}</h2></div>
            <HistoryTimeline entries={history} moreHref={`/events/${e.id}/activity`} />
          </section>
        </aside>
      </div>
    </div>
  );
}
