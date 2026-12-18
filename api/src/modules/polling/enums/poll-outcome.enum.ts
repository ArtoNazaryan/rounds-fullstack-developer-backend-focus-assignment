export enum PollOutcome {
  First = 'first',
  Changed = 'changed',
  Unchanged = 'unchanged',
  Incomplete = 'incomplete',
  NotListed = 'not_listed',
  Failed = 'failed',
}

export const OUTCOMES_WITH_LISTING: ReadonlySet<PollOutcome> = new Set([
  PollOutcome.First,
  PollOutcome.Changed,
  PollOutcome.Unchanged,
]);
