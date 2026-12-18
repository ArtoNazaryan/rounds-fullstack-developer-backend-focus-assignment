import 'reflect-metadata';
import { DataSource } from 'typeorm';
import type { Logger } from '../config/logger.js';
import { Competitor } from '../modules/competitors/entities/competitor.entity.js';
import { ListingVersion } from '../modules/polling/entities/listing-version.entity.js';
import { Poll } from '../modules/polling/entities/poll.entity.js';
import { CreateCompetitors1797580000000 } from './migrations/1797580000000-CreateCompetitors.js';
import { CreatePollHistory1797590000000 } from './migrations/1797590000000-CreatePollHistory.js';
import { CreateSummaries1797600000000 } from './migrations/1797600000000-CreateSummaries.js';
import { AddLlmDailyCap1797610000000 } from './migrations/1797610000000-AddLlmDailyCap.js';
import { AddCompetitorFirstListedAt1797620000000 } from './migrations/1797620000000-AddCompetitorFirstListedAt.js';
import { LlmUsage } from '../modules/summaries/entities/llm-usage.entity.js';
import { Summary } from '../modules/summaries/entities/summary.entity.js';
import { SummaryCacheEntry } from '../modules/summaries/entities/summary-cache.entity.js';
import { PinoTypeOrmLogger } from './typeorm-logger.js';

const SLOW_QUERY_MS = 1_000;

// Listed explicitly, not globbed: they load the same way under tsx, the build and the TypeORM CLI.
const ENTITIES = [Competitor, ListingVersion, Poll, Summary, SummaryCacheEntry, LlmUsage];
const MIGRATIONS = [
  CreateCompetitors1797580000000,
  CreatePollHistory1797590000000,
  CreateSummaries1797600000000,
  AddLlmDailyCap1797610000000,
  AddCompetitorFirstListedAt1797620000000,
];

export interface IDataSourceOptions {
  logger?: Logger;
  poolSize?: number;
}

export function createDataSource(url: string, options: IDataSourceOptions = {}): DataSource {
  return new DataSource({
    type: 'postgres',
    url,
    entities: ENTITIES,
    migrations: MIGRATIONS,
    migrationsTableName: 'typeorm_migrations',
    migrationsTransactionMode: 'each',
    synchronize: false,
    poolSize: options.poolSize ?? 10,
    maxQueryExecutionTime: SLOW_QUERY_MS,
    ...(options.logger
      ? { logger: new PinoTypeOrmLogger(options.logger), logging: true }
      : { logging: ['error', 'migration'] }),
  });
}
