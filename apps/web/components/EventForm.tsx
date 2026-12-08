'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiClientError, formatDateTimeIST, formatQuantity, t, type AvailabilityResult, type EventDetail } from '@artoholic/shared';
import { api } from '@/lib/api';
import ItemPicker, { type CategoryOpt } from '@/components/ItemPicker';
import MultiSelect from '@/components/MultiSelect';

type Opt = { id: string; label: string };
type Source = { kind: 'warehouse' | 'event'; id: string; qty: string };
type Line = { itemId: string; label: string; qty: string; sources: Source[] };
type Handover = { eventId: string; number: string; name?: string; endsAt?: string; freeQty: string };
/** create: everything; details: Admin edits the event (no items); items: the event's managers edit its items. */
export type EventFormMode = 'create' | 'details' | 'items';

const IST = '+05:30';
/** datetime-local value (IST wall clock) ↔ ISO instant. */
const toIso = (v: string) => (v ? new Date(`${v}:00${IST}`).toISOString() : null);
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16) : '');
/** Event Start Date defaults to the day after the items leave the warehouse (owner, 2026-12-08). */
export const dayAfter = (local: string) => (local ? toLocal(new Date(Date.parse(`${local}:00${IST}`) + 86_400_000).toISOString()) : '');

export default function EventForm({ event, mode = event ? 'details' : 'create', categories, warehouses, eventManagers, storeManagers, types }: {
  event?: EventDetail; mode?: EventFormMode; items?: Opt[]; categories: CategoryOpt[]; warehouses: Opt[]; eventManagers: Opt[]; storeManagers: Opt[]; types: Opt[];
}) {
  const router = useRouter();
  const showDetails = mode !== 'items';
  const showItems = mode !== 'details';
  const [focusLine, setFocusLine] = useState<number | null>(null);
  const [f, setF] = useState({
    name: event?.name ?? '', typeId: event?.typeId ?? '',
    venueName: event?.venueName ?? '', venueAddress: event?.venueAddress ?? '',
    startsAt: toLocal(event?.startsAt ?? null), leaveWarehouseAt: toLocal(event?.leaveWarehouseAt ?? null),
    expectedReturnDate: event?.expectedReturnDate ?? '', notes: event?.notes ?? ''
  });
  const [ems, setEms] = useState<string[]>(event?.eventManagers.map((m) => m.id) ?? []);
  const [sms, setSms] = useState<string[]>(event?.storeManagers.map((m) => m.id) ?? []);
  const [lines, setLines] = useState<Line[]>(() => event?.lines.map((l) => ({
    itemId: l.itemId, label: `${l.itemCode} · ${l.itemName}`, qty: l.plannedQty.replace(/\.?0+$/, ''),
    sources: l.sources.map((s) => ({ kind: s.type, id: (s.type === 'warehouse' ? s.warehouseId : s.eventId) ?? '', qty: s.qty.replace(/\.?0+$/, '') }))
  })) ?? []);
  const [avail, setAvail] = useState<AvailabilityResult['lines']>([]);
  const [handovers, setHandovers] = useState<Record<string, Handover[]>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const setLeave = (e: { target: { value: string } }) => {
    const leave = e.target.value;
    // Follow the leave date while the start date is empty or still the previous default.
    const follow = !f.startsAt || f.startsAt === dayAfter(f.leaveWarehouseAt);
    setF({ ...f, leaveWarehouseAt: leave, startsAt: follow ? dayAfter(leave) : f.startsAt });
  };

  const leaveIso = toIso(f.leaveWarehouseAt);
  // Live availability for each warehouse source (US2-1, SC-002).
  const probe = useMemo(() => lines.flatMap((l) => l.sources.map((s) => (l.sources.length === 1 ? { ...s, qty: l.qty } : s))
    .filter((s) => s.kind === 'warehouse' && l.itemId && Number(s.qty) > 0)
    .map((s) => ({ itemId: l.itemId, qty: s.qty, warehouseId: s.id || undefined }))), [lines]);
  useEffect(() => {
    if (!leaveIso || !f.expectedReturnDate || !probe.length) { setAvail([]); return; }
    const h = setTimeout(() => {
      void api.post<AvailabilityResult>('/api/v1/events/availability', { eventId: event?.id, leaveWarehouseAt: leaveIso, expectedReturnDate: f.expectedReturnDate, lines: probe })
        .then((r) => setAvail(r.lines)).catch(() => setAvail([]));
    }, 300);
    return () => clearTimeout(h);
  }, [leaveIso, f.expectedReturnDate, probe, event?.id]);
  // Earlier events that can hand items over directly (clarification).
  const itemKey = lines.map((l) => l.itemId).join();
  useEffect(() => {
    if (!leaveIso) return;
    for (const itemId of new Set(lines.map((l) => l.itemId).filter(Boolean))) {
      const q = new URLSearchParams({ itemId, leaveAt: leaveIso, ...(event?.id ? { eventId: event.id } : {}) });
      void api.get<{ items: Handover[] }>(`/api/v1/events/handover-sources?${q.toString()}`)
        .then((r) => setHandovers((cur) => ({ ...cur, [itemId]: r.items }))).catch(() => undefined);
    }
  }, [leaveIso, itemKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const availFor = (itemId: string, s: Source) => avail.find((a) => a.itemId === itemId && (s.id ? a.warehouseId === s.id : true));
  const updLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const updSource = (i: number, k: number, patch: Partial<Source>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, sources: l.sources.map((s, m) => (m === k ? { ...s, ...patch } : s)) } : l)));

  function payload() {
    const details = showDetails ? {
      name: f.name, typeId: f.typeId || null, venueName: f.venueName, venueAddress: f.venueAddress,
      // No end date on the form: the server ends the event on its expected return date.
      startsAt: toIso(f.startsAt), leaveWarehouseAt: leaveIso, expectedReturnDate: f.expectedReturnDate || null, notes: f.notes,
      eventManagerIds: ems, storeManagerIds: sms
    } : {};
    const items = showItems ? {
      lines: lines.filter((l) => l.itemId && Number(l.qty) > 0).map((l) => {
        const srcs = l.sources.length === 1 ? [{ ...l.sources[0]!, qty: l.qty }] : l.sources;
        return { itemId: l.itemId, plannedQty: l.qty, sources: srcs.filter((s) => s.id).map((s) => s.kind === 'warehouse'
          ? { type: 'warehouse' as const, warehouseId: s.id, qty: s.qty } : { type: 'event' as const, eventId: s.id, qty: s.qty }) };
      })
    } : {};
    return { ...details, ...items };
  }

  const addItem = (x: { id: string; label: string } | null) => {
    if (!x) return;
    const at = lines.findIndex((l) => l.itemId === x.id);
    if (at >= 0) { setFocusLine(at); return; }
    setLines((ls) => [...ls, { itemId: x.id, label: x.label, qty: '', sources: [{ kind: 'warehouse', id: warehouses[0]?.id ?? '', qty: '' }] }]);
    setFocusLine(lines.length);
  };
  useEffect(() => {
    if (focusLine === null) return;
    document.getElementById(`l-qty-${focusLine}`)?.focus();
    setFocusLine(null);
  }, [focusLine]);
  const handoverLabel = (h: Handover) => (h.name !== undefined
    ? t('ev.fromEventDetail', { number: h.number, name: h.name || '—', ends: h.endsAt ? formatDateTimeIST(h.endsAt).replace(/ IST$/, '') : '—', free: formatQuantity(h.freeQty, null) })
    : t('ev.fromEvent', { number: `${h.number} (${formatQuantity(h.freeQty, null)})` }));

  async function save(schedule: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      let saved: EventDetail;
      if (event) {
        saved = await api.request<EventDetail>('PATCH', `/api/v1/events/${event.id}`, { body: payload(), headers: { 'if-match': String(event.version) } });
        if (schedule && saved.status === 'draft') saved = await api.post<EventDetail>(`/api/v1/events/${event.id}/schedule`, {});
      } else {
        saved = await api.post<EventDetail>('/api/v1/events', { ...payload(), schedule });
      }
      router.push(`/events/${saved.id}`);
      router.refresh();
    } catch (err) {
      const d = err instanceof ApiClientError ? err.details : undefined;
      const fields = d?.fields as Record<string, string> | undefined;
      const missing = d?.missing as string[] | undefined;
      setMsg(fields ? Object.values(fields).join(' · ') : missing ? `${err instanceof Error ? err.message : ''} (${missing.join(', ')})` : err instanceof Error ? err.message : t('error.INTERNAL'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" className="card" aria-label={event ? t('ev.edit') : t('ev.new')} onSubmit={(e) => { e.preventDefault(); void save(false); }}>
      <h2>{mode === 'items' && event ? t('ev.itemsTitle', { number: `${event.number}${event.name ? ` · ${event.name}` : ''}` }) : event ? `${t('ev.edit')} · ${event.number}` : t('ev.new')}</h2>
      {showDetails ? (<>
      <div className="form-grid">
        <div><label htmlFor="f-name">{t('ev.name')}</label><input id="f-name" value={f.name} onChange={set('name')} /></div>
        <div>
          <label htmlFor="f-type">{t('ev.type')}</label>
          <select id="f-type" value={f.typeId} onChange={set('typeId')}>
            <option value="">{t('ev.any')}</option>
            {types.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </div>
        <div><label htmlFor="f-leave">{t('ev.leaveAt')}</label><input id="f-leave" type="datetime-local" value={f.leaveWarehouseAt} onChange={setLeave} /></div>
        <div>
          <label htmlFor="f-starts">{t('ev.starts')}</label>
          <input id="f-starts" type="datetime-local" value={f.startsAt} onChange={set('startsAt')} aria-describedby="f-starts-hint" />
          <p id="f-starts-hint" className="hint">{t('ev.startsHint')}</p>
        </div>
        <div><label htmlFor="f-return">{t('ev.returnDate')}</label><input id="f-return" type="date" value={f.expectedReturnDate} onChange={set('expectedReturnDate')} /></div>
        <div><label htmlFor="f-venue">{t('ev.venueName')}</label><input id="f-venue" value={f.venueName} onChange={set('venueName')} /></div>
        <div className="span-2"><label htmlFor="f-address">{t('ev.venueAddress')}</label><input id="f-address" value={f.venueAddress} onChange={set('venueAddress')} /></div>
        <div><MultiSelect id="f-ems" label={t('ev.eventManagers')} options={eventManagers} value={ems} onChange={setEms} /></div>
        <div><MultiSelect id="f-sms" label={t('ev.storeManagers')} options={storeManagers} value={sms} onChange={setSms} /></div>
      </div>
      <label htmlFor="f-notes">{t('ev.notes')}</label>
      <textarea id="f-notes" value={f.notes} onChange={set('notes')} />
      {event?.suggestedStoreManagers.length ? <p className="muted">{t('ev.suggested', { names: event.suggestedStoreManagers.map((s) => `${s.fullName} (${s.warehouseCode})`).join(', ') })}</p> : null}
      </>) : null}

      {showItems ? (<>
      <h3>{t('ev.items')}</h3>
      <div className="quick-add">
        <ItemPicker id="quick-add" label={t('ev.quickAdd')} categories={categories} value={null} clearOnPick onChange={addItem} />
        <p className="hint">{t('ev.quickAddHint')}</p>
      </div>
      {lines.length === 0 ? <p className="muted">{t('ev.noItems')}</p> : null}
      {lines.map((l, i) => (
        <div key={i} className="line-card">
          <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
            <div style={{ flex: 3, minWidth: 240 }}>
              <ItemPicker id={`l-item-${i}`} label={t('ev.item')} categories={categories}
                value={l.itemId ? { id: l.itemId, label: l.label } : null}
                onChange={(x) => updLine(i, { itemId: x?.id ?? '', label: x?.label ?? '' })} />
            </div>
            <div style={{ flex: 1, minWidth: 90 }}>
              <label htmlFor={`l-qty-${i}`}>{t('ev.qty')}</label>
              <input id={`l-qty-${i}`} inputMode="decimal" value={l.qty} onChange={(e) => updLine(i, { qty: e.target.value })} />
            </div>
            <button type="button" className="secondary" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>{t('ev.remove')}</button>
          </div>
          {l.sources.map((s, k) => {
            const a = s.kind === 'warehouse' ? availFor(l.itemId, l.sources.length === 1 ? { ...s, qty: l.qty } : s) : undefined;
            return (
              <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
                <div style={{ flex: 3, minWidth: 200 }}>
                  <label htmlFor={`l-src-${i}-${k}`}>{t('ev.source')}</label>
                  <select id={`l-src-${i}-${k}`} value={`${s.kind}:${s.id}`} onChange={(e) => {
                    const [kind, id] = e.target.value.split(':') as ['warehouse' | 'event', string];
                    updSource(i, k, { kind, id });
                  }}>
                    <option value="warehouse:" />
                    {warehouses.map((w) => <option key={w.id} value={`warehouse:${w.id}`}>{w.label}</option>)}
                    {(handovers[l.itemId] ?? []).map((h) => <option key={h.eventId} value={`event:${h.eventId}`}>{handoverLabel(h)}</option>)}
                  </select>
                </div>
                {l.sources.length > 1 ? (
                  <div style={{ flex: 1, minWidth: 90 }}>
                    <label htmlFor={`l-sqty-${i}-${k}`}>{t('ev.qty')}</label>
                    <input id={`l-sqty-${i}-${k}`} inputMode="decimal" value={s.qty} onChange={(e) => updSource(i, k, { qty: e.target.value })} />
                  </div>
                ) : null}
                {a ? (
                  <p data-testid={`avail-${i}-${k}`} className={Number(a.shortfall) > 0 ? 'error' : 'muted'} style={{ margin: 0, minHeight: 44, display: 'flex', alignItems: 'center' }}>
                    {Number(a.shortfall) > 0
                      ? t('ev.short', { available: formatQuantity(a.available, null), short: formatQuantity(a.shortfall, null) })
                      : t('ev.availability', { available: formatQuantity(a.available, null) })}
                  </p>
                ) : null}
              </div>
            );
          })}
          <button type="button" className="secondary" onClick={() => updLine(i, { sources: [...l.sources, { kind: 'warehouse', id: '', qty: '' }] })}>{t('ev.split')}</button>
        </div>
      ))}
      </>) : null}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
        {mode === 'items' ? <button type="submit" disabled={busy}>{t('ev.saveItems')}</button> : (<>
          {!event || event.status === 'draft' ? <button type="submit" className="secondary" disabled={busy}>{t('ev.saveDraft')}</button> : null}
          <button type="button" disabled={busy} onClick={() => void save(true)}>{event && event.status !== 'draft' ? t('ev.save') : t('ev.saveSchedule')}</button>
        </>)}
      </div>
      {msg ? <p role="alert" className="error">{msg}</p> : null}
    </form>
  );
}
