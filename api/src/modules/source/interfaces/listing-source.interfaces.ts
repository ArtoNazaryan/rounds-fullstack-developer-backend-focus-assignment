import type { RequestPriority } from '../enums/request-priority.enum.js';
import type { TSourceFetchResult } from '../types/source-fetch-result.types.js';

/** The port the rest of the app uses to read listings; tests replace it with a fake. */
export interface IListingSource {
  fetchListing(competitorId: string, priority?: RequestPriority): Promise<TSourceFetchResult>;
}

export interface IListingSourceClientOptions {
  baseUrl: string;
  timeoutMs: number;
  /** How many times one fetch waits out a 429 before giving up for this poll. */
  maxRateLimitRetries: number;
}

export interface IRateLimiterOptions {
  ratePerSecond: number;
}
