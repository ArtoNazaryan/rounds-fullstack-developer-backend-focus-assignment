export enum SummaryUnavailableReason {
  FirstSnapshot = 'first_snapshot',
  NoChange = 'no_change',
  NoListing = 'no_listing',
  Generating = 'generating',
  LlmFailed = 'llm_failed',
  LlmUnusable = 'llm_unusable',
  DailyCapReached = 'daily_cap_reached',
}
