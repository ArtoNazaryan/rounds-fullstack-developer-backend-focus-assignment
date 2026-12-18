import type { Logger } from '../../config/logger.js';

export interface IWorkerPoolOptions<TJob> {
  name: string;
  /** How often to look for new work when idle. */
  tickMs: number;
  /** Most jobs running at once. */
  concurrency: number;
  claim(limit: number): Promise<TJob[]>;
  process(job: TJob): Promise<unknown>;
  logger: Logger;
}

/**
 * Claims work from the database and runs it with bounded concurrency. Free slots are refilled as
 * soon as a job finishes, and `wake()` skips the wait when new work is known to exist.
 */
export class WorkerPool<TJob> {
  private readonly running = new Set<Promise<void>>();
  private timer: NodeJS.Timeout | undefined;
  private started = false;
  private ticking = false;

  constructor(private readonly options: IWorkerPoolOptions<TJob>) {}

  start(): void {
    if (this.started) return;
    this.started = true;
    this.schedule(0);
  }

  async stop(): Promise<void> {
    this.started = false;
    clearTimeout(this.timer);
    await Promise.allSettled(this.running);
  }

  wake(): void {
    if (this.started) this.schedule(0);
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.tick(), delayMs);
  }

  private async tick(): Promise<void> {
    if (!this.started || this.ticking) return;
    this.ticking = true;
    try {
      const freeSlots = this.options.concurrency - this.running.size;
      const jobs = freeSlots > 0 ? await this.options.claim(freeSlots) : [];
      for (const job of jobs) this.launch(job);
    } catch (error) {
      this.options.logger.error({ error, pool: this.options.name }, '[WorkerPool] could not claim work');
    } finally {
      this.ticking = false;
      if (this.started) this.schedule(this.options.tickMs);
    }
  }

  private launch(job: TJob): void {
    const run = this.options
      .process(job)
      .then(() => undefined)
      .catch((error: unknown) => {
        this.options.logger.error({ error, pool: this.options.name, job }, '[WorkerPool] job crashed');
      })
      .finally(() => {
        this.running.delete(run);
        this.wake();
      });
    this.running.add(run);
  }
}
