import type { DataSource } from 'typeorm';
import { BackgroundJobs } from './common/jobs/background-jobs.js';
import type { Logger } from './config/logger.js';
import type { TAppConfig } from './config/types/app-config.types.js';
import { CompetitorController } from './modules/competitors/controllers/competitor.controller.js';
import { CompetitorRepository } from './modules/competitors/repositories/competitor.repository.js';
import { CompetitorScheduleService } from './modules/competitors/services/competitor-schedule.service.js';
import { CompetitorService } from './modules/competitors/services/competitor.service.js';
import { SnapshotController } from './modules/polling/controllers/snapshot.controller.js';
import { createPollJob } from './modules/polling/jobs/poll.job.js';
import { ListingVersionRepository } from './modules/polling/repositories/listing-version.repository.js';
import { PollRepository } from './modules/polling/repositories/poll.repository.js';
import { PollerService } from './modules/polling/services/poller.service.js';
import { TimelineService } from './modules/polling/services/timeline.service.js';
import { RetentionService } from './modules/polling/services/retention.service.js';
import { PeriodicJob } from './modules/maintenance/jobs/periodic.job.js';
import type { IListingSource } from './modules/source/interfaces/listing-source.interfaces.js';
import { ListingSourceClient } from './modules/source/services/listing-source.client.js';
import { RateLimiter } from './modules/source/services/rate-limiter.service.js';
import type { ISummarizer } from './modules/summaries/interfaces/summary-request.interfaces.js';
import { createSummaryJob } from './modules/summaries/jobs/summary.job.js';
import { LlmUsageRepository } from './modules/summaries/repositories/llm-usage.repository.js';
import { SummaryCacheRepository } from './modules/summaries/repositories/summary-cache.repository.js';
import { SummaryRepository } from './modules/summaries/repositories/summary.repository.js';
import { OpenAiSummarizer } from './modules/summaries/services/openai-summarizer.service.js';
import { SummaryService } from './modules/summaries/services/summary.service.js';
import { EventListener } from './modules/events/services/event-listener.service.js';
import { EventPublisher } from './modules/events/services/event-publisher.service.js';
import { LlmUsageController } from './modules/summaries/controllers/llm-usage.controller.js';

/** Tests replace external I/O (the HTTP source, the LLM) with fakes at these ports. */
export interface IContainerOverrides {
  listingSource?: IListingSource;
  summarizer?: ISummarizer;
}

export interface IContainer {
  competitorService: CompetitorService;
  scheduleService: CompetitorScheduleService;
  pollerService: PollerService;
  retentionService: RetentionService;
  summaryService: SummaryService;
  competitorController: CompetitorController;
  snapshotController: SnapshotController;
  llmUsageController: LlmUsageController;
  backgroundJobs: BackgroundJobs;
  /** Runs on every instance (not only the leader): each one serves its own SSE clients. */
  eventListener: EventListener;
}

/** Builds every service once and wires the dependencies by hand: small enough not to need a DI framework. */
export function createContainer(
  dataSource: DataSource,
  config: TAppConfig,
  logger: Logger,
  overrides: IContainerOverrides = {},
): IContainer {
  const listingSource =
    overrides.listingSource ??
    new ListingSourceClient(
      config.source,
      new RateLimiter({ ratePerSecond: config.source.rateLimitPerSecond }),
      logger,
    );
  const summarizer = overrides.summarizer ?? new OpenAiSummarizer(config.llm);
  const eventPublisher = new EventPublisher();

  const competitorRepository = new CompetitorRepository(dataSource);
  const competitorService = new CompetitorService(dataSource, competitorRepository, listingSource, logger);
  const scheduleService = new CompetitorScheduleService(competitorRepository, config.poll.leaseSeconds);

  const summaryService = new SummaryService(
    dataSource,
    new SummaryRepository(dataSource),
    new SummaryCacheRepository(dataSource),
    new LlmUsageRepository(dataSource),
    summarizer,
    eventPublisher,
    config.llm,
    logger,
  );
  const summaryJob = createSummaryJob(
    summaryService,
    { tickMs: config.llm.tickMs, concurrency: config.llm.concurrency, llmTimeoutMs: config.llm.timeoutMs },
    logger,
  );

  const pollRepository = new PollRepository(dataSource);
  const versionRepository = new ListingVersionRepository(dataSource);
  const pollerService = new PollerService(
    dataSource,
    listingSource,
    scheduleService,
    pollRepository,
    versionRepository,
    summaryService,
    eventPublisher,
    // A change means a summary is waiting: start it now instead of at the next tick.
    { ...config.poll, onChange: () => summaryJob.wake() },
    logger,
  );
  const timelineService = new TimelineService(competitorService, pollRepository, summaryService);
  const retentionService = new RetentionService(
    pollRepository,
    versionRepository,
    config.retention.days,
    logger,
  );
  const retentionJob = new PeriodicJob(
    {
      name: 'retention',
      intervalMs: config.retention.intervalMinutes * 60_000,
      run: () => retentionService.purge(),
    },
    logger,
  );

  return {
    competitorService,
    scheduleService,
    pollerService,
    retentionService,
    summaryService,
    competitorController: new CompetitorController(competitorService),
    snapshotController: new SnapshotController(timelineService),
    llmUsageController: new LlmUsageController(summaryService),
    backgroundJobs: new BackgroundJobs([
      createPollJob(scheduleService, pollerService, config.poll, logger),
      summaryJob,
      retentionJob,
    ]),
    eventListener: new EventListener({ databaseUrl: config.database.url, reconnectBaseMs: 1_000 }, logger),
  };
}
