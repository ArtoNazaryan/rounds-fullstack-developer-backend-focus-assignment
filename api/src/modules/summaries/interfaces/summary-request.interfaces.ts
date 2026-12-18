import type { IFieldChange } from '../../source/interfaces/listing.interfaces.js';
import type { SummaryStatus } from '../enums/summary-status.enum.js';

export interface ISummaryRequest {
  competitorId: string;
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
  attempt: number;
}

export interface ISummarizer {
  readonly model: string;
  summarize(request: ISummaryRequest): Promise<string>;
}

export interface ISummaryOptions {
  maxAttempts: number;
  retryBaseMs: number;
  dailyCap: number;
}

export interface ILlmUsageDto {
  day: string;
  calls: number;
  cap: number;
}

export interface ISummaryView {
  status: SummaryStatus;
  text: string | null;
  error: string | null;
}
