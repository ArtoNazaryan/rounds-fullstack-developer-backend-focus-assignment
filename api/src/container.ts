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
import type { IListingSource } from './modules/source/interfaces/listing-source.interfaces.js';
import { ListingSourceClient } from './modules/source/services/listing-source.client.js';
import { RateLimiter } from './modules/source/services/rate-limiter.service.js';

export interface IContainerOverrides {
  /** Tests replace the real HTTP source with a fake at this port. */
  listingSource?: IListingSource;
}

export interface IContainer {
  competitorService: CompetitorService;
  scheduleService: CompetitorScheduleService;
  pollerService: PollerService;
  competitorController: CompetitorController;
  snapshotController: SnapshotController;
  backgroundJobs: BackgroundJobs;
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

  const competitorRepository = new CompetitorRepository(dataSource);
  const competitorService = new CompetitorService(dataSource, competitorRepository, listingSource, logger);
  const scheduleService = new CompetitorScheduleService(competitorRepository, config.poll.leaseSeconds);

  const pollRepository = new PollRepository(dataSource);
  const pollerService = new PollerService(
    dataSource,
    listingSource,
    scheduleService,
    pollRepository,
    new ListingVersionRepository(),
    config.poll,
    logger,
  );
  const timelineService = new TimelineService(competitorService, pollRepository);

  return {
    competitorService,
    scheduleService,
    pollerService,
    competitorController: new CompetitorController(competitorService),
    snapshotController: new SnapshotController(timelineService),
    backgroundJobs: new BackgroundJobs([createPollJob(scheduleService, pollerService, config.poll, logger)]),
  };
}
