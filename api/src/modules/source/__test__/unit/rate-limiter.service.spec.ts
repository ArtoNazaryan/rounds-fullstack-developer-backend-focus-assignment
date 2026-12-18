import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestPriority } from '../../enums/request-priority.enum.js';
import { RateLimiter } from '../../services/rate-limiter.service.js';

describe('RateLimiter', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('spaces requests evenly at the configured rate', async () => {
    const limiter = new RateLimiter({ ratePerSecond: 4 });
    const grantedAt: number[] = [];

    const all = [0, 1, 2].map(() => limiter.acquire().then(() => grantedAt.push(Date.now())));
    await vi.runAllTimersAsync();
    await Promise.all(all);

    expect(grantedAt).toEqual([0, 250, 500]);
  });

  it('serves high-priority requests before queued normal ones', async () => {
    const limiter = new RateLimiter({ ratePerSecond: 1 });
    const order: string[] = [];
    await limiter.acquire();

    const normal = limiter.acquire(RequestPriority.Normal).then(() => order.push('normal'));
    const high = limiter.acquire(RequestPriority.High).then(() => order.push('high'));
    await vi.runAllTimersAsync();
    await Promise.all([normal, high]);

    expect(order).toEqual(['high', 'normal']);
  });

  it('holds every request until a pause ends', async () => {
    const limiter = new RateLimiter({ ratePerSecond: 10 });
    limiter.pauseUntil(2_000);
    let grantedAt = -1;

    const waiting = limiter.acquire().then(() => {
      grantedAt = Date.now();
    });
    await vi.runAllTimersAsync();
    await waiting;

    expect(grantedAt).toBeGreaterThanOrEqual(2_000);
  });
});
