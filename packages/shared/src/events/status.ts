/** Event lifecycle (005 FR-009). 005 moves Draft/Scheduled/Cancelled; 006 drives the rest. */
export const EVENT_STATUSES = ['draft', 'scheduled', 'dispatching', 'in_transit', 'at_site', 'returning', 'reconciling', 'closed', 'cancelled'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

const NEXT: Record<EventStatus, readonly EventStatus[]> = {
  draft: ['scheduled', 'cancelled'],
  scheduled: ['dispatching', 'cancelled'],
  dispatching: ['in_transit'],
  in_transit: ['at_site'],
  at_site: ['returning'],
  returning: ['reconciling'],
  reconciling: ['closed'],
  closed: [],
  cancelled: []
};

export function canTransition(from: EventStatus, to: EventStatus): boolean {
  return NEXT[from].includes(to);
}

/** Statuses that hold or will hold stock: they count against availability. */
export const COMMITTED_STATUSES: readonly EventStatus[] = ['scheduled', 'dispatching', 'in_transit', 'at_site', 'returning', 'reconciling'];

/** Before dispatch, everything about an event can still change. */
export function isEditable(status: EventStatus): boolean {
  return status === 'draft' || status === 'scheduled';
}

/**
 * Events dashboard columns (owner, 2026-12-08). Each column groups lifecycle statuses; the lifecycle itself is
 * unchanged and still moves only through the event checklists.
 */
export const BOARD_COLUMNS = ['new', 'dispatched', 'in_progress', 'completed', 'at_store', 'closed'] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];
const COLUMN_OF: Record<EventStatus, BoardColumn | null> = {
  draft: 'new',
  scheduled: 'new',
  dispatching: 'dispatched',
  in_transit: 'dispatched',
  at_site: 'in_progress',
  returning: 'completed',
  reconciling: 'at_store',
  closed: 'closed',
  cancelled: null
};
/** The dashboard column for a status; cancelled events sit outside the board. */
export function boardColumn(status: EventStatus): BoardColumn | null {
  return COLUMN_OF[status];
}
export function statusesInColumn(column: BoardColumn): EventStatus[] {
  return EVENT_STATUSES.filter((s) => COLUMN_OF[s] === column);
}
