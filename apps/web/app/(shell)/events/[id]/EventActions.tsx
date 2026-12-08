'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiClientError, t, type EventStatus } from '@artoholic/shared';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';

/** Buttons in the event header: edit details (Admin), edit items (the event's managers), schedule, copy, cancel. */
export default function EventActions({ id, status, isAdmin, canEditDetails, canEditItems }: {
  id: string; status: EventStatus; isAdmin: boolean; canEditDetails: boolean; canEditItems: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      router.refresh();
    } catch (err) {
      const d = err instanceof ApiClientError ? err.details : undefined;
      const missing = d?.missing as string[] | undefined;
      setMsg(err instanceof Error ? `${err.message}${missing ? ` (${missing.join(', ')})` : ''}` : t('error.INTERNAL'));
    } finally {
      setBusy(false);
    }
  };
  const cancellable = isAdmin && (status === 'draft' || status === 'scheduled');
  return (
    <div className="event-actions">
      <div className="event-actions__row">
        {canEditDetails ? <Link className="button-link secondary" href={`/events/${id}/edit`}>{t('ev.editDetails')}</Link> : null}
        {canEditItems ? <Link className="button-link secondary" href={`/events/${id}/items`}>{t('ev.editItems')}</Link> : null}
        {isAdmin && status === 'draft' ? (
          <button type="button" className="small-pad" disabled={busy} onClick={() => void run(() => api.post(`/api/v1/events/${id}/schedule`, {}).then(() => undefined))}>{t('ev.schedule')}</button>
        ) : null}
        {isAdmin ? (
          <button type="button" className="secondary small-pad" disabled={busy} onClick={() => void run(async () => {
            const c = await api.post<{ id: string }>(`/api/v1/events/${id}/copy`, {});
            router.push(`/events/${c.id}/edit`);
          })}>{t('ev.copy')}</button>
        ) : null}
        {cancellable ? <button type="button" className="danger small-pad" disabled={busy} onClick={() => setCancelling(true)}>{t('ev.cancel')}</button> : null}
      </div>
      {msg ? <p role="alert" className="error">{msg}</p> : null}
      {cancelling ? (
        <Modal title={t('ev.cancel')} onClose={() => setCancelling(false)}>
          <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api.post(`/api/v1/events/${id}/cancel`, { reason }); setCancelling(false); }); }}>
            <label htmlFor="cancel-reason">{t('ev.cancelReason')}</label>
            <input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="modal-foot">
              <button type="button" className="secondary" onClick={() => setCancelling(false)}>{t('common.close')}</button>
              <button type="submit" className="danger" disabled={busy || reason.trim().length < 3}>{t('ev.cancel')}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
