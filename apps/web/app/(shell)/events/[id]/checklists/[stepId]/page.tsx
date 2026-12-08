import Link from 'next/link';
import { STEP_TYPES, t, type MessageKey } from '@artoholic/shared';
import { requirePageAuth, can } from '@/lib/server-auth';
import Forbidden from '@/components/Forbidden';
import ChecklistTable from '@/components/checklist/ChecklistTable';
import { canPerform, loadStep } from '@/server/checklists/steps';

export const dynamic = 'force-dynamic';

export default async function StepPage({ params }: { params: { id: string; stepId: string } }) {
  const auth = await requirePageAuth();
  if (!can(auth, 'events.view')) return <Forbidden />;
  const step = await loadStep(auth, params.id, params.stepId).catch(() => null);
  if (!step) return <Forbidden />;
  const mine = await canPerform(auth, { event_id: step.eventId, step: step.step, warehouse_id: step.warehouseId });
  const n = STEP_TYPES.indexOf(step.step) + 1;
  return (
    <div className="event-page">
      <section className="card event-hero">
        <p className="crumbs"><Link href="/approvals">{t('module.checklists')}</Link>{' / '}<Link href={`/events/${step.eventId}`}>{`${step.eventNumber} · ${step.eventName}`}</Link></p>
        <div className="event-hero__top">
          <div>
            <h1>{[t(`ck.step.${step.step}` as MessageKey), step.warehouseCode].filter(Boolean).join(' · ')}</h1>
            <p className="event-hero__meta">
              <span className={`pill ck-${step.status}`}>{t(`ck.stepStatus.${step.status}` as MessageKey)}</span>
              <span>{t('ck.stepOf', { n })}</span>
              {step.round > 1 ? <span>{t('ck.round', { n: step.round })}</span> : null}
            </p>
          </div>
        </div>
        <ol className="stepper" aria-label={t('ck.checklists')}>
          {STEP_TYPES.map((s, i) => (
            <li key={s} className={i + 1 < n ? 'done' : i + 1 === n ? 'current' : undefined}>
              <span className="stepper__dot">{i + 1 < n ? '✓' : i + 1}</span>
              <span>{t(`ck.step.${s}` as MessageKey)}</span>
            </li>
          ))}
        </ol>
      </section>
      <ChecklistTable step={step} canPerform={mine} />
    </div>
  );
}
