import type { Server } from 'node:http';
import { createApp } from './app.js';
import { loadAppConfig } from './config/app-config.js';
import { createLogger } from './config/logger.js';
import { createContainer } from './container.js';
import { createDataSource } from './database/data-source.js';

const config = loadAppConfig();
const logger = createLogger(config.server);

const dataSource = createDataSource(config.database.url, { logger });
await dataSource.initialize();
if (config.database.runMigrations) {
  const applied = await dataSource.runMigrations();
  logger.info({ applied: applied.map((migration) => migration.name) }, '[Server] migrations applied');
}

const container = createContainer(dataSource, config, logger);
const app = createApp({ logger, dataSource, container });
const server: Server = app.listen(config.server.port, config.server.host, () => {
  logger.info(
    { host: config.server.host, port: config.server.port },
    '[Server] CompetitorPulse API listening',
  );
});
container.pollJob.start();
logger.info(
  { intervalSeconds: config.poll.intervalSeconds, source: config.source.baseUrl },
  '[Server] poller started',
);

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, '[Server] shutting down');
  await container.pollJob.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await dataSource.destroy();
  process.exit(0);
}

process.on('SIGINT', (signal) => void shutdown(signal));
process.on('SIGTERM', (signal) => void shutdown(signal));
