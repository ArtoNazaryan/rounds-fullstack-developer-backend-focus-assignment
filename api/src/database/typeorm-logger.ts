import type { Logger as TypeOrmLogger } from 'typeorm';
import type { Logger } from '../config/logger.js';

/** Routes TypeORM's own logging into pino, so all output stays structured. */
export class PinoTypeOrmLogger implements TypeOrmLogger {
  constructor(private readonly logger: Logger) {}

  logQuery(): void {
    // Every query would flood the logs; slow queries and errors are logged below.
  }

  logQueryError(error: string | Error, query: string): void {
    this.logger.error({ error, query }, '[Database] query failed');
  }

  logQuerySlow(time: number, query: string): void {
    this.logger.warn({ ms: time, query }, '[Database] slow query');
  }

  logSchemaBuild(message: string): void {
    this.logger.debug(`[Database] ${message}`);
  }

  logMigration(message: string): void {
    this.logger.info(`[Database] ${message}`);
  }

  log(level: 'log' | 'info' | 'warn', message: unknown): void {
    if (level === 'warn') this.logger.warn({ message }, '[Database] warning');
    else this.logger.debug({ message }, '[Database] message');
  }
}
