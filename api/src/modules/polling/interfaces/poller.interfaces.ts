export interface IPollerOptions {
  intervalSeconds: number;
  /** Spreads polls so competitors added together don't stay in lockstep (0.1 = ±10%). */
  jitterRatio: number;
  /** Wait before polling again after a failed or incomplete poll. */
  retrySeconds: number;
  /** Called after a poll found a change worth summarising. */
  onChange?(): void;
}
