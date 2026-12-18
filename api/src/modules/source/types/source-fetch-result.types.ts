import type {
  IFailedFetchResult,
  IListedFetchResult,
  INotListedFetchResult,
  IRateLimitedFetchResult,
} from '../interfaces/source-fetch-result.interfaces.js';

export type TSourceFetchResult =
  IListedFetchResult | INotListedFetchResult | IRateLimitedFetchResult | IFailedFetchResult;
