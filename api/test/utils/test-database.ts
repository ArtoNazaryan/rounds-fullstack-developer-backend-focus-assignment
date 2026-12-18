import type { DataSource } from 'typeorm';
import { loadAppConfig } from '../../src/config/app-config.js';
import { createDataSource } from '../../src/database/data-source.js';

export async function createTestDataSource(): Promise<DataSource> {
  const dataSource = createDataSource(loadAppConfig().database.url, { poolSize: 4 });
  await dataSource.initialize();
  await dataSource.runMigrations();
  return dataSource;
}

export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas.map((metadata) => `"${metadata.tableName}"`);
  if (tables.length > 0) await dataSource.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
}
