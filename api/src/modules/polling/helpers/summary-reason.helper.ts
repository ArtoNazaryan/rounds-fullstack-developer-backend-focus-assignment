import { SummaryStatus } from '../../summaries/enums/summary-status.enum.js';
import { PollOutcome } from '../enums/poll-outcome.enum.js';
import { SummaryUnavailableReason } from '../enums/summary-unavailable-reason.enum.js';

const REASON_BY_OUTCOME: Readonly<
  Record<Exclude<PollOutcome, PollOutcome.Changed>, SummaryUnavailableReason>
> = {
  [PollOutcome.First]: SummaryUnavailableReason.FirstSnapshot,
  [PollOutcome.Unchanged]: SummaryUnavailableReason.NoChange,
  [PollOutcome.Incomplete]: SummaryUnavailableReason.NoListing,
  [PollOutcome.NotListed]: SummaryUnavailableReason.NoListing,
  [PollOutcome.Failed]: SummaryUnavailableReason.NoListing,
};

const REASON_BY_STATUS: Readonly<
  Record<Exclude<SummaryStatus, SummaryStatus.Ready>, SummaryUnavailableReason>
> = {
  [SummaryStatus.Pending]: SummaryUnavailableReason.Generating,
  [SummaryStatus.Failed]: SummaryUnavailableReason.LlmFailed,
  [SummaryStatus.Unusable]: SummaryUnavailableReason.LlmUnusable,
  [SummaryStatus.CapReached]: SummaryUnavailableReason.DailyCapReached,
};

/** Null when a summary is there to show. */
export function summaryUnavailableReason(
  outcome: PollOutcome,
  summaryStatus: SummaryStatus | null,
): SummaryUnavailableReason | null {
  if (outcome !== PollOutcome.Changed) return REASON_BY_OUTCOME[outcome];
  if (summaryStatus === SummaryStatus.Ready) return null;
  // A change always queues a summary; a missing row would be a bug, shown as a failure rather than hidden.
  return summaryStatus ? REASON_BY_STATUS[summaryStatus] : SummaryUnavailableReason.LlmFailed;
}
