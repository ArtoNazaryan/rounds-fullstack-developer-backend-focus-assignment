const JITTER_MIN = 0.8;
const JITTER_SPAN = 0.4;

export function retryDelayMs(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(exponential * (JITTER_MIN + random() * JITTER_SPAN));
}
