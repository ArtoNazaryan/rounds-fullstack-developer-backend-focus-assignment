/** Why a timeline entry has no summary, so the UI can always explain it. */
export enum SummaryUnavailableReason {
  FirstSnapshot = 'first_snapshot',
  NoChange = 'no_change',
  /** The poll got no listing (failed, incomplete or not listed): nothing to summarise. */
  NoListing = 'no_listing',
  Generating = 'generating',
  LlmFailed = 'llm_failed',
  LlmUnusable = 'llm_unusable',
  DailyCapReached = 'daily_cap_reached',
}
