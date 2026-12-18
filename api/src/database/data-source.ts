import 'reflect-metadata';
import { DataSource } from 'typeorm';
import type { Logger } from '../config/logger.js';
import { Competitor } from '../modules/competitors/entities/competitor.entity.js';
import { CreateCompetitors1797580000000 } from './migrations/1797580000000-CreateCompetitors.js';
import { PinoTypeOrmLogger } from './typeorm-logger.js';

const SLOW_QUERY_MS = 1_000;

// Listed explicitly, not globbed: they load the same way under tsx, the build and the TypeORM CLI.
const ENTITIES = [Competitor];
const MIGRATIONS = [CreateCompetitors1797580000000];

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
