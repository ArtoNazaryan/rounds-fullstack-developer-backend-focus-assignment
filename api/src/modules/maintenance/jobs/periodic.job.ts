import type { IBackgroundJob } from '../../../common/jobs/background-jobs.js';
import type { Logger } from '../../../config/logger.js';
import type { IPeriodicJobOptions } from '../interfaces/periodic-job.interfaces.js';

/** Runs a task on start and then every interval; never two runs at once. */
export class PeriodicJob implements IBackgroundJob {
  private timer: NodeJS.Timeout | undefined;
  private current: Promise<void> | undefined;

  constructor(
    private readonly options: IPeriodicJobOptions,
    private readonly logger: Logger,
  ) {}

  start(): void {
    if (this.timer) return;
    this.trigger();
    this.timer = setInterval(() => this.trigger(), this.options.intervalMs);
  }

  async stop(): Promise<void> {
    clearInterval(this.timer);
    this.timer = undefined;
    await this.current;
  }

  private trigger(): void {
    if (this.current) return;
    this.current = this.options
      .run()
      .then(() => undefined)
      .catch((error: unknown) => {
        this.logger.error({ error, job: this.options.name }, '[PeriodicJob] run failed; next run will retry');
      })
      .finally(() => {
        this.current = undefined;
      });
  }
}
