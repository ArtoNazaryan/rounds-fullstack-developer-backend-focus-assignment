import type { Server } from 'node:http';
import { createApp } from './app.js';
import { LeaderElection } from './common/jobs/leader-election.js';
import { LEADER_LOCK_KEY } from './common/jobs/leader-lock.constants.js';
import { loadAppConfig } from './config/app-config.js';
import { createLogger } from './config/logger.js';
import { createContainer } from './container.js';
import { createDataSource } from './database/data-source.js';

const SHUTDOWN_TIMEOUT_MS = 15_000;

const config = loadAppConfig();
const logger = createLogger(config.server);

const dataSource = createDataSource(config.database.url, { logger });
await dataSource.initialize();
if (config.database.runMigrations) {
  const applied = await dataSource.runMigrations();
  logger.info({ applied: applied.map((migration) => migration.name) }, '[Server] migrations applied');
}

const container = createContainer(dataSource, config, logger);
await container.eventListener.start();
const app = createApp({ logger, dataSource, container });
const server: Server = app.listen(config.server.port, config.server.host, () => {
  logger.info(
    { host: config.server.host, port: config.server.port },
    '[Server] CompetitorPulse API listening',
  );
});

// Every instance serves the API; only the elected leader polls and runs the other jobs.
const leaderElection = config.jobs.enabled
  ? new LeaderElection({
      databaseUrl: config.database.url,
      lockKey: LEADER_LOCK_KEY,
      checkIntervalMs: config.jobs.leaderCheckMs,
      onElected: () => container.backgroundJobs.start(),
      onDemoted: () => container.backgroundJobs.stop(),
      logger,
    })
  : undefined;
leaderElection?.start();
logger.info(
  {
    backgroundJobs: config.jobs.enabled,
    pollIntervalSeconds: config.poll.intervalSeconds,
    source: config.source.baseUrl,
  },
  '[Server] started',
);

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, '[Server] shutting down');
  // In-flight polls and LLM calls get a chance to finish, but never longer than this.
  setTimeout(() => {
    logger.error('[Server] shutdown took too long; exiting');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
  await leaderElection?.stop();
  // Open SSE streams would keep server.close() waiting forever.
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await container.eventListener.stop();
  await dataSource.destroy();
  process.exit(0);
}

process.on('SIGINT', (signal) => void shutdown(signal));
process.on('SIGTERM', (signal) => void shutdown(signal));
