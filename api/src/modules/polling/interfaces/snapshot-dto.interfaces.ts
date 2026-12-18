import type { SummaryStatus } from '../../summaries/enums/summary-status.enum.js';
import type { PollOutcome } from '../enums/poll-outcome.enum.js';

/**
 * One timeline entry: one poll. Listing fields are null when the poll got no listing
 * (failed, incomplete or not listed); `error` then says why.
 */
export interface ISnapshotDto {
  id: string;
  fetchedAt: string;
  outcome: PollOutcome;
  title: string | null;
  tagline: string | null;
  price: string | null;
  description: string | null;
  /** Differs, in a way that matters, from the previous listing. */
  changed: boolean;
  /** The LLM summary; null until it is ready, or when there is none (see summaryStatus). */
  summary: string | null;
  /** Null when the poll needs no summary (anything but a change). */
  summaryStatus: SummaryStatus | null;
  error: string | null;
}
