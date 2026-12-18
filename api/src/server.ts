import type { Server } from 'node:http';
import { createApp } from './app.js';
import { loadAppConfig } from './config/app-config.js';
import { createLogger } from './config/logger.js';

const config = loadAppConfig();
const logger = createLogger(config.server);

const app = createApp({ logger });
const server: Server = app.listen(config.server.port, config.server.host, () => {
  logger.info(
    { host: config.server.host, port: config.server.port },
    '[Server] CompetitorPulse API listening',
  );
});

let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, '[Server] shutting down');
  await new Promise<void>((resolve) => server.close(() => resolve()));
  process.exit(0);
}

process.on('SIGINT', (signal) => void shutdown(signal));
process.on('SIGTERM', (signal) => void shutdown(signal));
