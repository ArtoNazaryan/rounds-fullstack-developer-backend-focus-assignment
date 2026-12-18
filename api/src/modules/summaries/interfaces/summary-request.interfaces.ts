import type { IFieldChange } from '../../source/interfaces/listing.interfaces.js';
import type { SummaryStatus } from '../enums/summary-status.enum.js';

/** Everything the LLM needs, stored with the queued summary so the job never re-reads poll history. */
export interface ISummaryRequest {
  competitorId: string;
  /** Product name as listed now, so the summary can say "Acme CRM" instead of an id. */
  title: string;
  changes: IFieldChange[];
}

export interface INewSummary {
  pollId: string;
  previousHash: string;
  currentHash: string;
  request: ISummaryRequest;
}

export interface IClaimedSummaryRow {
  poll_id: string;
  attempts: number;
}

export interface ISummaryJob {
  pollId: string;
  /** 1 for the first try. */
  attempt: number;
}

/** The port to an LLM; tests swap in a fake. */
export interface ISummarizer {
  /** Part of the cache key, so switching models never serves another model's text. */
  readonly model: string;
  summarize(request: ISummaryRequest): Promise<string>;
}

export interface ISummaryOptions {
  maxAttempts: number;
  retryBaseMs: number;
  /** Most LLM calls per UTC day, retries included, across all instances. */
  dailyCap: number;
}

export interface ILlmUsageDto {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  calls: number;
  cap: number;
}

/** What the timeline shows about one poll's summary. */
export interface ISummaryView {
  status: SummaryStatus;
  text: string | null;
  error: string | null;
}
