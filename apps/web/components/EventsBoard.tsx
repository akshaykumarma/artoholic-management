'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BOARD_COLUMNS, boardColumn, formatDateTimeIST, formatPlainDate, t, type BoardColumn, type MessageKey } from '@artoholic/shared';
import StatusPill from './StatusPill';

export type BoardEvent = {
  id: string; number: string; name: string; typeName: string | null; status: Parameters<typeof boardColumn>[0]; venueName: string;
  startsAt: string | null; leaveWarehouseAt: string | null; expectedReturnDate: string | null; overbooked: boolean;
  eventManagers: string[]; lineCount: number;
};

const VIEW_KEY = 'artoholic.board.view';
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
const short = (iso: string | null) => (iso ? formatDateTimeIST(iso).replace(/ IST$/, '') : '—');

function Card({ e }: { e: BoardEvent }) {
  return (
    <Link href={`/events/${e.id}`} className="board-card" aria-label={`${e.number} ${e.name || ''}`}>
      <div className="board-card__top">
        <span className="board-card__number">{e.number}</span>
        <StatusPill status={e.status} />
      </div>
      <div className="board-card__name">{e.name || e.number}</div>
      {e.venueName ? <div className="board-card__meta">{e.venueName}</div> : null}
      <div className="board-card__dates">
        {e.leaveWarehouseAt ? <span>{t('board.leaves', { date: short(e.leaveWarehouseAt) })}</span> : null}
        {e.startsAt ? <span>{t('board.starts', { date: short(e.startsAt) })}</span> : null}
        {e.expectedReturnDate ? <span>{t('board.returns', { date: formatPlainDate(e.expectedReturnDate) })}</span> : null}
      </div>
      <div className="board-card__foot">
        <span className="board-card__type">{e.typeName ?? ''}</span>
        {e.overbooked ? <span className="pill st-cancelled">{t('ev.overbooked')}</span> : null}
        <span className="avatars" aria-label={e.eventManagers.join(', ')}>
          {e.eventManagers.slice(0, 3).map((m) => <span key={m} className="avatar" title={m}>{initials(m)}</span>)}
        </span>
      </div>
    </Link>
  );
}

export default function EventsBoard({ events, types, canCreate }: { events: BoardEvent[]; types: string[]; canCreate: boolean }) {
  const [view, setView] = useState<'board' | 'list'>('board');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [only, setOnly] = useState<BoardColumn | null>(null);
  const [cancelled, setCancelled] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY);
      if (saved === 'list' || saved === 'board') setView(saved);
    } catch { /* storage unavailable */ }
  }, []);
  const choose = (v: 'board' | 'list') => {
    setView(v);
    try { window.localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ }
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return events.filter((e) => (!needle || `${e.number} ${e.name} ${e.venueName} ${e.eventManagers.join(' ')}`.toLowerCase().includes(needle))
      && (!type || e.typeName === type));
  }, [events, q, type]);
  const byColumn = useMemo(() => {
    const out = Object.fromEntries(BOARD_COLUMNS.map((c) => [c, [] as BoardEvent[]])) as Record<BoardColumn, BoardEvent[]>;
    for (const e of filtered) {
      const c = boardColumn(e.status);
      if (c) out[c].push(e);
    }
    return out;
  }, [filtered]);
  const cancelledEvents = filtered.filter((e) => e.status === 'cancelled');
  const columns = only ? [only] : BOARD_COLUMNS;
  const listRows = filtered.filter((e) => (only ? boardColumn(e.status) === only : cancelled || e.status !== 'cancelled'));

  return (
    <div className="board-page">
      <div className="page-head">
        <h1>{t('board.title')}</h1>
        {canCreate ? <Link href="/events/new" className="button-link">{`+ ${t('ev.new')}`}</Link> : null}
      </div>

      <div className="tiles" role="group" aria-label={t('board.status')}>
        {BOARD_COLUMNS.map((c) => (
          <button key={c} type="button" className={`tile col-${c}`} aria-pressed={only === c} onClick={() => setOnly(only === c ? null : c)}>
            <span className="tile__count">{byColumn[c].length}</span>
            <span className="tile__label">{t(`board.col.${c}` as MessageKey)}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input type="search" aria-label={t('board.search')} placeholder={t('board.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label={t('ev.type')} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t('board.allTypes')}</option>
          {types.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={cancelled} onChange={(e) => setCancelled(e.target.checked)} />
          {t('board.showCancelled')}
        </label>
        {only ? <button type="button" className="secondary small" onClick={() => setOnly(null)}>{t('board.showAll')}</button> : null}
        <div className="segmented" role="group" aria-label={t('board.view.board')}>
          <button type="button" aria-pressed={view === 'board'} onClick={() => choose('board')}>{t('board.view.board')}</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => choose('list')}>{t('board.view.list')}</button>
        </div>
      </div>

      {view === 'board' ? (
        <div className="board" data-testid="events-board">
          {columns.map((c) => (
            <section key={c} className={`board-column col-${c}`} aria-labelledby={`col-${c}`}>
              <header className="board-column__head">
                <h2 id={`col-${c}`}>{t(`board.col.${c}` as MessageKey)}</h2>
                <span className="board-column__count">{byColumn[c].length}</span>
              </header>
              <div className="board-column__body">
                {byColumn[c].length ? byColumn[c].map((e) => <Card key={e.id} e={e} />) : <p className="muted board-empty">{t('board.empty')}</p>}
              </div>
            </section>
          ))}
          {cancelled && !only ? (
            <section className="board-column col-cancelled" aria-labelledby="col-cancelled">
              <header className="board-column__head">
                <h2 id="col-cancelled">{t('board.cancelled')}</h2>
                <span className="board-column__count">{cancelledEvents.length}</span>
              </header>
              <div className="board-column__body">
                {cancelledEvents.length ? cancelledEvents.map((e) => <Card key={e.id} e={e} />) : <p className="muted board-empty">{t('board.empty')}</p>}
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="card table-card">
          {listRows.length === 0 ? <p>{t('board.noEvents')}</p> : (
            <table className="responsive" data-testid="events-list">
              <thead>
                <tr>
                  <th>{t('ev.number')}</th><th>{t('ev.name')}</th><th>{t('board.stage')}</th><th>{t('board.status')}</th>
                  <th>{t('ev.leaveAt')}</th><th>{t('ev.starts')}</th><th>{t('ev.returnDate')}</th><th>{t('ev.venueName')}</th><th>{t('board.managers')}</th>
                </tr>
              </thead>
              <tbody>
                {listRows.map((e) => {
                  const c = boardColumn(e.status);
                  return (
                    <tr key={e.id}>
                      <td data-label={t('ev.number')}>{e.number}</td>
                      <td data-label={t('ev.name')}><Link href={`/events/${e.id}`}>{e.name || e.number}</Link></td>
                      <td data-label={t('board.stage')}>{c ? t(`board.col.${c}` as MessageKey) : t('board.cancelled')}</td>
                      <td data-label={t('board.status')}><StatusPill status={e.status} />{e.overbooked ? <span className="pill st-cancelled">{t('ev.overbooked')}</span> : null}</td>
                      <td data-label={t('ev.leaveAt')}>{short(e.leaveWarehouseAt)}</td>
                      <td data-label={t('ev.starts')}>{short(e.startsAt)}</td>
                      <td data-label={t('ev.returnDate')}>{e.expectedReturnDate ? formatPlainDate(e.expectedReturnDate) : '—'}</td>
                      <td data-label={t('ev.venueName')}>{e.venueName || '—'}</td>
                      <td data-label={t('board.managers')}>{e.eventManagers.join(', ') || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
