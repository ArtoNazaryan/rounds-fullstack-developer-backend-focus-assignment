/** What one poll found. Every poll is stored with one of these, so the timeline can explain each entry. */
export enum PollOutcome {
  /** First listing we ever got for this competitor: nothing to compare with. */
  First = 'first',
  Changed = 'changed',
  Unchanged = 'unchanged',
  /** The source left a field missing, null or empty: not compared, retried soon. */
  Incomplete = 'incomplete',
  /** The source answered 404. */
  NotListed = 'not_listed',
  /** Timeout, 5xx, unreadable body, or still rate-limited after retries. */
  Failed = 'failed',
}

/** Outcomes that point at a listing version. */
export const OUTCOMES_WITH_LISTING: ReadonlySet<PollOutcome> = new Set([
  PollOutcome.First,
  PollOutcome.Changed,
  PollOutcome.Unchanged,
]);
