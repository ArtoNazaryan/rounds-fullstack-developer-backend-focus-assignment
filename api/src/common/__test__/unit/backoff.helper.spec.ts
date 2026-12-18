import { describe, expect, it } from 'vitest';
import { retryDelayMs } from '../../helpers/backoff.helper.js';

const NO_JITTER = (): number => 0.5;

describe('retryDelayMs', () => {
  it('doubles the delay on each attempt', () => {
    expect([1, 2, 3].map((attempt) => retryDelayMs(attempt, 1_000, 60_000, NO_JITTER))).toEqual([
      1_000, 2_000, 4_000,
    ]);
  });

  it('never exceeds the cap', () => {
    expect(retryDelayMs(20, 1_000, 60_000, NO_JITTER)).toBe(60_000);
  });

  it('spreads delays by ±20%', () => {
    expect(retryDelayMs(1, 1_000, 60_000, () => 0)).toBe(800);
    expect(retryDelayMs(1, 1_000, 60_000, () => 1)).toBe(1_200);
  });
});
