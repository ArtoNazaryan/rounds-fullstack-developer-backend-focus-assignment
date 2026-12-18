const JITTER_MIN = 0.8;
const JITTER_SPAN = 0.4;

/** Exponential backoff (base, 2×base, 4×base, …) capped at `maxMs`, with ±20% jitter so retries spread out. */
export function retryDelayMs(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(exponential * (JITTER_MIN + random() * JITTER_SPAN));
}
