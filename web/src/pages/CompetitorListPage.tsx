import type { ReactElement } from 'react';
import { CompetitorRow } from '../components/CompetitorRow';
import { LlmUsageNote } from '../components/LlmUsageNote';
import { TrackCompetitorForm } from '../components/TrackCompetitorForm';
import { useCompetitors, useRemoveCompetitor } from '../hooks/useCompetitors';

export function CompetitorListPage(): ReactElement {
  const competitors = useCompetitors();
  const removeCompetitor = useRemoveCompetitor();
  const list = competitors.data ?? [];

  return (
    <section>
      <TrackCompetitorForm />

      {competitors.isPending && <p className="muted">Loading competitors…</p>}
      {competitors.error && <p className="error">Could not load competitors: {competitors.error.message}</p>}
      {competitors.isSuccess && list.length === 0 && (
        <p className="muted">Nothing tracked yet. Add a competitor id above.</p>
      )}

      {list.length > 0 && (
        <ul className="competitor-list">
          {list.map((competitor) => (
            <CompetitorRow
              key={competitor.id}
              competitor={competitor}
              removing={removeCompetitor.isPending && removeCompetitor.variables === competitor.id}
              onRemove={() => removeCompetitor.mutate(competitor.id)}
            />
          ))}
        </ul>
      )}
      {removeCompetitor.error && (
        <p className="error" role="alert">
          Could not remove: {removeCompetitor.error.message}
        </p>
      )}

      <LlmUsageNote />
    </section>
  );
}
