import { useMemo, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/api-error';
import { SnapshotCard } from '../components/SnapshotCard';
import { buildTimeline } from '../helpers/timeline.helper';
import { useSnapshots } from '../hooks/useSnapshots';

export function CompetitorTimelinePage(): ReactElement {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const snapshots = useSnapshots(id);
  const timeline = useMemo(() => buildTimeline(snapshots.data ?? []), [snapshots.data]);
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
    </section>
  );
}
