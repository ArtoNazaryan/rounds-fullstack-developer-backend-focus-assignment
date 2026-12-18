import type { DataSource } from 'typeorm';
import type { TAppConfig } from './config/types/app-config.types.js';
import type { Logger } from './config/logger.js';
import { CompetitorController } from './modules/competitors/controllers/competitor.controller.js';
import { CompetitorRepository } from './modules/competitors/repositories/competitor.repository.js';
import { CompetitorService } from './modules/competitors/services/competitor.service.js';
import type { IListingSource } from './modules/source/interfaces/listing-source.interfaces.js';
import { ListingSourceClient } from './modules/source/services/listing-source.client.js';
import { RateLimiter } from './modules/source/services/rate-limiter.service.js';

export interface IContainerOverrides {
  /** Tests replace the real HTTP source with a fake at this port. */
  listingSource?: IListingSource;
}

export interface IContainer {
  listingSource: IListingSource;
  competitorService: CompetitorService;
  competitorController: CompetitorController;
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

  const competitorService = new CompetitorService(
    dataSource,
    new CompetitorRepository(dataSource),
    listingSource,
    logger,
  );

  return {
    listingSource,
    competitorService,
    competitorController: new CompetitorController(competitorService),
  };
}
