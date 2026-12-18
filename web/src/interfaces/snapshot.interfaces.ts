import type { PollOutcome } from '../enums/poll-outcome.enum';
import type { SummaryUnavailableReason } from '../enums/summary-unavailable-reason.enum';

export interface IFieldChange {
  field: 'title' | 'tagline' | 'price' | 'description';
  before: string;
  after: string;
}

export interface ISnapshot {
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
  summaryUnavailableReason: SummaryUnavailableReason | null;
  summaryError: string | null;
  error: string | null;
}

export interface ISnapshotPage {
  limit: number;
  before: string | null;
}
