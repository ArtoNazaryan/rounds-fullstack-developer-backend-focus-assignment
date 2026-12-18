/** How one request to the listing source ended. */
export enum FetchOutcome {
  Listed = 'listed',
  NotListed = 'not_listed',
  RateLimited = 'rate_limited',
  Failed = 'failed',
}
