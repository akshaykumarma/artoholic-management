import Link from 'next/link';
import { formatDateTimeIST, t } from '@artoholic/shared';
import type { HistoryEntry } from '@/server/events/history';

/** Event history as a timeline (owner, 2026-12-08: visible to everyone who can see the event). */
export default function HistoryTimeline({ entries, moreHref }: { entries: HistoryEntry[]; moreHref?: string }) {
  if (!entries.length) return <p className="muted">{t('hist.empty')}</p>;
  return (
    <>
      <ol className="timeline" data-testid="event-history">
        {entries.map((e, i) => (
          <li key={i} className={`timeline__item kind-${e.kind}`}>
            <div className="timeline__head">
              <strong>{e.title}</strong>
              <span className="muted">{`${e.actor ?? t('hist.system')} · ${formatDateTimeIST(e.at).replace(/ IST$/, '')}`}</span>
            </div>
            {e.details.length ? (
              <ul className="timeline__details">
                {e.details.map((d, j) => <li key={j} className={e.kind === 'message' ? 'timeline__message' : undefined}>{d}</li>)}
              </ul>
            ) : null}
          </li>
        ))}
      </ol>
      {moreHref ? <p><Link href={moreHref}>{t('hist.seeAll')}</Link></p> : null}
    </>
  );
}
