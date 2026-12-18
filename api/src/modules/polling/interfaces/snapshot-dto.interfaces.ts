import type { IFieldChange } from '../../source/interfaces/listing.interfaces.js';
import type { SummaryStatus } from '../../summaries/enums/summary-status.enum.js';
import type { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { SummaryUnavailableReason } from '../enums/summary-unavailable-reason.enum.js';

export interface ISnapshotDto {
  id: string;
  fetchedAt: string;
  outcome: PollOutcome;
  title: string | null;
  tagline: string | null;
  price: string | null;
  description: string | null;
  changed: boolean;
  changes: IFieldChange[];
  summary: string | null;
  summaryStatus: SummaryStatus | null;
  summaryUnavailableReason: SummaryUnavailableReason | null;
  summaryError: string | null;
  error: string | null;
}
