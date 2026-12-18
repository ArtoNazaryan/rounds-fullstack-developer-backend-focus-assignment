import { describe, expect, it } from 'vitest';
import { parseRetryAfterMs } from '../../helpers/retry-after.helper.js';

const NOW = Date.parse('2026-09-10T12:00:00Z');

describe('parseRetryAfterMs', () => {
  it('reads delta-seconds', () => {
    expect(parseRetryAfterMs('3', NOW)).toBe(3_000);
  });

  it('reads an HTTP date relative to now', () => {
    expect(parseRetryAfterMs('Thu, 10 Sep 2026 12:00:05 GMT', NOW)).toBe(5_000);
  });

  it('falls back to one second when the header is missing or unreadable', () => {
    expect(parseRetryAfterMs(null, NOW)).toBe(1_000);
    expect(parseRetryAfterMs('soon', NOW)).toBe(1_000);
  });

  it('caps very long waits at one minute', () => {
    expect(parseRetryAfterMs('3600', NOW)).toBe(60_000);
  });
});
