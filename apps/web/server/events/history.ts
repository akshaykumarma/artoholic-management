import Decimal from 'decimal.js';
import { formatDateTimeIST, formatPlainDate, t, type EventDetail, type MessageKey } from '@artoholic/shared';
import { getPool } from '../../db/client';
import type { Authenticated } from '../auth/sessions';
import { requireEventAccess } from './events';

export interface HistoryEntry {
  at: string;
  actor: string | null;
  kind: 'change' | 'checklist' | 'damage' | 'message' | 'notification';
  title: string;
  details: string[];
}

type Raw = { at: Date; actor: string | null; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null };
const q = (v: string | number) => new Decimal(v).toString();
const tryT = (key: string, params?: Record<string, string | number>) => {
  try {
    const v = t(key as MessageKey, params);
    return v && !v.startsWith('hist.') ? v : null;
  } catch {
    return null;
  }
};

const FIELDS: Array<[keyof EventDetail, MessageKey, (v: unknown) => string]> = [
  ['name', 'ev.name', String],
  ['typeName', 'ev.type', String],
  ['venueName', 'ev.venueName', String],
  ['venueAddress', 'ev.venueAddress', String],
  ['leaveWarehouseAt', 'ev.leaveAt', (v) => formatDateTimeIST(String(v))],
  ['startsAt', 'ev.starts', (v) => formatDateTimeIST(String(v))],
  ['expectedReturnDate', 'ev.returnDate', (v) => formatPlainDate(String(v))],
  ['notes', 'ev.notes', String]
];

/** Plain-language differences between two saved versions of an event. */
export function describeChange(before: EventDetail | null, after: EventDetail | null): string[] {
  if (!before || !after) return [];
  const out: string[] = [];
  for (const [k, label, fmt] of FIELDS) {
    const a = before[k] ?? null;
    const b = after[k] ?? null;
    if ((a ?? '') === (b ?? '')) continue;
    out.push(t('hist.field', { field: t(label), from: a === null || a === '' ? '—' : fmt(a), to: b === null || b === '' ? '—' : fmt(b) }));
  }
  const people = (label: MessageKey, x: Array<{ fullName: string }> = [], y: Array<{ fullName: string }> = []) => {
    const was = x.map((p) => p.fullName);
    const now = y.map((p) => p.fullName);
    const added = now.filter((n) => !was.includes(n));
    const removed = was.filter((n) => !now.includes(n));
    if (added.length) out.push(t('hist.peopleAdded', { role: t(label), names: added.join(', ') }));
    if (removed.length) out.push(t('hist.peopleRemoved', { role: t(label), names: removed.join(', ') }));
  };
  people('ev.eventManagers', before.eventManagers, after.eventManagers);
  people('ev.storeManagers', before.storeManagers, after.storeManagers);
  const totals = (d: EventDetail) => {
    const m = new Map<string, { name: string; qty: Decimal }>();
    for (const l of d.lines ?? []) {
      const cur = m.get(l.itemId);
      m.set(l.itemId, { name: l.itemName, qty: (cur?.qty ?? new Decimal(0)).plus(l.plannedQty) });
    }
    return m;
  };
  const a = totals(before);
  const b = totals(after);
  for (const [id, v] of b) {
    const was = a.get(id);
    if (!was) out.push(t('hist.itemAdded', { item: v.name, qty: q(v.qty.toString()) }));
    else if (!was.qty.eq(v.qty)) out.push(t('hist.itemQty', { item: v.name, from: q(was.qty.toString()), to: q(v.qty.toString()) }));
  }
  for (const [id, v] of a) if (!b.has(id)) out.push(t('hist.itemRemoved', { item: v.name, qty: q(v.qty.toString()) }));
  return out;
}

function describe(r: Raw): HistoryEntry {
  const at = new Date(r.at).toISOString();
  const base = { at, actor: r.actor };
  const after = r.after ?? {};
  if (r.action === 'event.created') {
    const d = r.after as unknown as EventDetail | null;
    const items = (d?.lines ?? []).map((l) => `${l.itemName} × ${q(l.plannedQty)}`);
    return { ...base, kind: 'change', title: t('hist.created'), details: items.length ? [t('hist.withItems', { items: items.join(', ') })] : [] };
  }
  if (r.action === 'event.updated' || r.action === 'event.items_updated') {
    const details = describeChange(r.before as unknown as EventDetail, r.after as unknown as EventDetail);
    return { ...base, kind: 'change', title: t(r.action === 'event.items_updated' ? 'hist.itemsUpdated' : 'hist.updated'), details };
  }
  if (r.action === 'event.round_added') {
    const lines = (after.lines as Array<{ plannedQty: string }> | undefined) ?? [];
    return { ...base, kind: 'change', title: t('hist.roundAdded', { n: String(after.round ?? '') }), details: lines.length ? [t('hist.roundLines', { n: lines.length })] : [] };
  }
  const step = /^checklist\.(\w+)_submitted$/.exec(r.action);
  if (step) return { ...base, kind: 'checklist', title: t('hist.checklist', { step: tryT(`ck.step.${step[1]}`) ?? step[1]! }), details: [] };
  if (r.action.startsWith('damage.')) {
    return { ...base, kind: 'damage', title: tryT(`hist.${r.action}`) ?? r.action, details: [] };
  }
  if (r.action === 'event.cancelled' && after.cancelledReason) {
    return { ...base, kind: 'change', title: t('hist.event.cancelled'), details: [String(after.cancelledReason)] };
  }
  return { ...base, kind: 'change', title: tryT(`hist.${r.action}`) ?? r.action, details: [] };
}

/**
 * The event's history for everyone who can see the event (owner, 2026-12-08): who created, edited, scheduled,
 * dispatched or closed it and what changed, plus every WhatsApp/email message in full (owner rule: permanent log).
 */
export async function eventHistory(auth: Authenticated, eventId: string, limit = 500): Promise<HistoryEntry[]> {
  await requireEventAccess(auth, eventId);
  const db = getPool();
  const { rows } = await db.query<Raw>(
    `SELECT a.occurred_at AS at, u.full_name AS actor, a.action, a.before, a.after
       FROM audit_entries a LEFT JOIN users u ON u.id = a.actor_user_id
      WHERE a.entity_type = 'event' AND a.entity_id = $1
      ORDER BY a.occurred_at DESC, a.id DESC LIMIT $2`,
    [eventId, limit]
  );
  const { rows: msgs } = await db.query<{ at: Date; channel: string; status: string; to: string; text: string | null }>(
    `SELECT m.queued_at AS at, m.channel, m.status, m.to_address AS to, m.rendered_text AS text
       FROM messages m WHERE m.record_type = 'event' AND m.record_id = $1 ORDER BY m.queued_at DESC LIMIT $2`,
    [eventId, limit]
  );
  const entries = [
    // A save that changed nothing visible is left out of the history (the audit log still has it).
    ...rows.map(describe).filter((e) => !(e.kind === 'change' && e.details.length === 0 && /^(Updated)/.test(e.title))),
    ...msgs.map((m): HistoryEntry => ({
      at: new Date(m.at).toISOString(), actor: null, kind: 'message',
      title: t('hist.message', { channel: tryT(`hist.channel.${m.channel}`) ?? m.channel, to: m.to, status: tryT(`hist.msgStatus.${m.status}`) ?? m.status }),
      details: m.text ? [m.text] : []
    }))
  ];
  return entries.sort((x, y) => y.at.localeCompare(x.at)).slice(0, limit);
}
