import type { RequestPriority } from '../enums/request-priority.enum.js';
import type { TSourceFetchResult } from '../types/source-fetch-result.types.js';

export interface IListingSource {
  fetchListing(competitorId: string, priority?: RequestPriority): Promise<TSourceFetchResult>;
}

export interface IListingSourceClientOptions {
  baseUrl: string;
  timeoutMs: number;
  maxRateLimitRetries: number;
}

export interface IRateLimiterOptions {
  ratePerSecond: number;
}
