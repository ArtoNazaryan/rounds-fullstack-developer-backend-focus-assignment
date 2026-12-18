import { useMemo, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/api-error';
import { SnapshotCard } from '../components/SnapshotCard';
import { buildTimeline, mergeSnapshotPages } from '../helpers/timeline.helper';
import { useSnapshots } from '../hooks/useSnapshots';

export function CompetitorTimelinePage(): ReactElement {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const snapshots = useSnapshots(id);
  const timeline = useMemo(
    () => buildTimeline(mergeSnapshotPages(snapshots.data?.pages ?? [])),
    [snapshots.data],
  );
  const notTracked = snapshots.error instanceof ApiError && snapshots.error.status === 404;

  return (
    <section>
      <button type="button" className="secondary" onClick={() => void navigate('/')}>
        ← Back to competitors
      </button>
      <h2 className="timeline-title">{id}</h2>

      {snapshots.isPending && <p className="muted">Loading history…</p>}
      {notTracked && <p className="error">“{id}” is not tracked.</p>}
      {snapshots.error && !notTracked && (
        <p className="error">Could not load history: {snapshots.error.message}</p>
      )}
      {snapshots.isSuccess && timeline.length === 0 && (
        <p className="muted">No polls yet. The first one runs right after a competitor is added.</p>
      )}

      <ol className="timeline">
        {timeline.map((entry) => (
          <SnapshotCard key={entry.snapshot.id} entry={entry} />
        ))}
      </ol>

      {snapshots.hasNextPage && (
        <button
          type="button"
          className="secondary load-older"
          disabled={snapshots.isFetchingNextPage}
          onClick={() => void snapshots.fetchNextPage()}
        >
          {snapshots.isFetchingNextPage ? 'Loading…' : 'Load older snapshots'}
        </button>
      )}
      {snapshots.isSuccess && !snapshots.hasNextPage && timeline.length > 0 && (
        <p className="muted">That is the whole stored history (polls are kept for 90 days).</p>
      )}
      {snapshots.isFetchNextPageError && (
        <p className="error">Could not load older snapshots: {snapshots.error.message}</p>
      )}
    </section>
  );
}
