import type { ReactElement } from 'react';
import {
  fieldLabel,
  formatTime,
  noListingText,
  showsChangesInstead,
  summaryReasonText,
} from '../helpers/timeline.helper';
import type { ITimelineEntry } from '../interfaces/timeline.interfaces';

export function SnapshotCard({ entry }: { entry: ITimelineEntry }): ReactElement {
  const { snapshot, folded } = entry;
  const oldestFolded = folded.at(-1);
  const hasListing = snapshot.title !== null;
  const reason = snapshot.summaryUnavailableReason;

  if (!hasListing) {
    return (
      <li className="snapshot snapshot-compact">
        <div className="snapshot-time">{formatTime(snapshot.fetchedAt)}</div>
        <div className="snapshot-problem">{noListingText(snapshot)}</div>
      </li>
    );
  }

  return (
    <li className={`snapshot${snapshot.changed ? ' snapshot-changed' : ''}`}>
      <div className="snapshot-time">{formatTime(snapshot.fetchedAt)}</div>
      {oldestFolded && (
        <details className="snapshot-folded">
          <summary>
            {folded.length + 1} polls with no change since {formatTime(oldestFolded.fetchedAt)}
          </summary>
          <ul>
            {[snapshot, ...folded].map((poll) => (
              <li key={poll.id}>{formatTime(poll.fetchedAt)}</li>
            ))}
          </ul>
        </details>
      )}
      <div>
        <strong>{snapshot.title}</strong> — {snapshot.tagline}
      </div>
      <div>{snapshot.price}</div>
      <div>{snapshot.description}</div>

      {snapshot.summary && <p className="snapshot-summary">{snapshot.summary}</p>}
      {reason && (
        <p className="snapshot-reason" title={snapshot.summaryError ?? undefined}>
          {summaryReasonText(reason)}
        </p>
      )}
      {showsChangesInstead(reason) && snapshot.changes.length > 0 && (
        <ul className="snapshot-changes">
          {snapshot.changes.map((change) => (
            <li key={change.field}>
              {fieldLabel(change.field)}: <del>{change.before}</del> → <ins>{change.after}</ins>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
