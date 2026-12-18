import { RequestPriority } from '../enums/request-priority.enum.js';
import type { IRateLimiterOptions } from '../interfaces/listing-source.interfaces.js';

interface IWaiter {
  resolve(): void;
}

export class RateLimiter {
  private tokens = 1;
  private lastRefillAt = Date.now();
  private pausedUntil = 0;
  private readonly queue: IWaiter[] = [];
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly options: IRateLimiterOptions) {}

  acquire(priority: RequestPriority = RequestPriority.Normal): Promise<void> {
    return new Promise<void>((resolve) => {
      if (priority === RequestPriority.High) this.queue.unshift({ resolve });
      else this.queue.push({ resolve });
      this.drain();
    });
  }

  pauseUntil(timestamp: number): void {
    this.pausedUntil = Math.max(this.pausedUntil, timestamp);
    this.tokens = 0;
    this.lastRefillAt = Math.max(Date.now(), this.pausedUntil);
    this.drain();
  }

  get pendingCount(): number {
    return this.queue.length;
  }

  private drain(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const now = Date.now();
    this.refill(now);

    while (this.queue.length > 0 && now >= this.pausedUntil && this.tokens >= 1) {
      this.tokens -= 1;
      this.queue.shift()?.resolve();
    }
    if (this.queue.length === 0) return;

    const waitMs =
      now < this.pausedUntil
        ? this.pausedUntil - now
        : Math.ceil(((1 - this.tokens) / this.options.ratePerSecond) * 1_000);
    this.timer = setTimeout(() => this.drain(), Math.max(waitMs, 1));
    this.timer.unref();
  }

  private refill(now: number): void {
    if (now <= this.lastRefillAt) return;
    const earned = ((now - this.lastRefillAt) / 1_000) * this.options.ratePerSecond;
    this.tokens = Math.min(1, this.tokens + earned);
    this.lastRefillAt = now;
  }
}
