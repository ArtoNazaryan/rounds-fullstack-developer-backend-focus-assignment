import { useState, type FormEvent, type ReactElement } from 'react';
import { SourceStatus } from '../enums/source-status.enum';
import { useAddCompetitor } from '../hooks/useCompetitors';

export function TrackCompetitorForm(): ReactElement {
  const [id, setId] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const addCompetitor = useAddCompetitor();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = id.trim();
    if (!trimmed) return;

    setNotice(null);
    addCompetitor.mutate(trimmed, {
      onSuccess: (competitor) => {
        setId('');
        if (competitor.sourceStatus === SourceStatus.Unverified) {
          setNotice(
            `Tracking "${competitor.id}". The source didn't answer just now, so the first poll will verify it.`,
          );
        }
      },
    });
  }

  return (
    <form className="track-form" onSubmit={handleSubmit}>
      <div className="track-form-row">
        <input
          aria-label="Competitor id"
          placeholder="competitor id, e.g. acme-crm"
          value={id}
          onChange={(event) => {
            setId(event.target.value);
            addCompetitor.reset();
          }}
          disabled={addCompetitor.isPending}
        />
        <button type="submit" disabled={addCompetitor.isPending || id.trim() === ''}>
          {addCompetitor.isPending ? 'Checking…' : 'Track'}
        </button>
      </div>
      {addCompetitor.error && (
        <p className="error" role="alert">
          {addCompetitor.error.message}
        </p>
      )}
      {notice && <p className="notice">{notice}</p>}
    </form>
  );
}
