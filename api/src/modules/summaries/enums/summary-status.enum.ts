export enum SummaryStatus {
  /** Waiting for the LLM (first try or a retry). */
  Pending = 'pending',
  Ready = 'ready',
  /** The LLM failed on every attempt, or rejected the request. */
  Failed = 'failed',
  /** The LLM answered, but with nothing we can show (empty, cut off or far too long). */
  Unusable = 'unusable',
}
