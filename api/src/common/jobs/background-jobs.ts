export interface IBackgroundJob {
  start(): void;
  stop(): Promise<void>;
}

/** Starts and stops every background job together, as one unit owned by the elected leader. */
export class BackgroundJobs {
  constructor(private readonly jobs: readonly IBackgroundJob[]) {}

  start(): void {
    for (const job of this.jobs) job.start();
  }

  async stop(): Promise<void> {
    await Promise.allSettled(this.jobs.map((job) => job.stop()));
  }
}
