import type { IFieldChange } from '../../source/interfaces/listing.interfaces.js';
import type { SummaryStatus } from '../../summaries/enums/summary-status.enum.js';
import type { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { SummaryUnavailableReason } from '../enums/summary-unavailable-reason.enum.js';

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
  /** Field-by-field difference from the previous listing; empty unless changed. Shown when there is no summary. */
  changes: IFieldChange[];
  /** The LLM summary; null when there is none to show, and summaryUnavailableReason says why. */
  summary: string | null;
  /** Null when the poll needs no summary (anything but a change). */
  summaryStatus: SummaryStatus | null;
  summaryUnavailableReason: SummaryUnavailableReason | null;
  /** Technical detail behind a failed summary (e.g. the LLM error). */
  summaryError: string | null;
  /** Why the poll got no listing. */
  error: string | null;
}
