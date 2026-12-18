import type { FetchFailureReason } from '../enums/fetch-failure-reason.enum.js';
import type { FetchOutcome } from '../enums/fetch-outcome.enum.js';

export interface IListedFetchResult {
  outcome: FetchOutcome.Listed;
  body: Record<string, unknown>;
}

export interface INotListedFetchResult {
  outcome: FetchOutcome.NotListed;
}

export interface IRateLimitedFetchResult {
  outcome: FetchOutcome.RateLimited;
  retryAfterMs: number;
}

export interface IFailedFetchResult {
  outcome: FetchOutcome.Failed;
  reason: FetchFailureReason;
  detail: string;
  httpStatus: number | null;
}
