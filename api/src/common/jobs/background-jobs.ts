export interface IBackgroundJob {
  start(): void;
  stop(): Promise<void>;
}

export class BackgroundJobs {
  constructor(private readonly jobs: readonly IBackgroundJob[]) {}

  start(): void {
    for (const job of this.jobs) job.start();
  }

  async stop(): Promise<void> {
    await Promise.allSettled(this.jobs.map((job) => job.stop()));
  }
}
