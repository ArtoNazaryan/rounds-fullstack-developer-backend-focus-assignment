/** What the listing source last told us about a tracked competitor. */
export enum SourceStatus {
  /** Added while the source could not answer; the first poll decides. */
  Unverified = 'unverified',
  Listed = 'listed',
  /** The source answers 404: unknown id, or delisted for now. */
  NotListed = 'not_listed',
}
