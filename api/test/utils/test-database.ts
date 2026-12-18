import type { DataSource } from 'typeorm';
import { loadAppConfig } from '../../src/config/app-config.js';
import { createDataSource } from '../../src/database/data-source.js';

/** Connects to the test database (from .env.test) and brings its schema up to date. */
export async function createTestDataSource(): Promise<DataSource> {
  const dataSource = createDataSource(loadAppConfig().database.url, { poolSize: 4 });
  await dataSource.initialize();
  await dataSource.runMigrations();
  return dataSource;
}

/** Empties every application table, so each spec starts from a known state. */
export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas.map((metadata) => `"${metadata.tableName}"`);
  if (tables.length > 0) await dataSource.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
}
