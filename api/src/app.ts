import cors from 'cors';
import express, { type Express } from 'express';
import type { DataSource } from 'typeorm';
import { createErrorHandler, notFoundHandler } from './common/http/error-handler.middleware.js';
import type { Logger } from './config/logger.js';
import { createHealthRouter } from './modules/health/routes/health.routes.js';

export interface IAppDependencies {
  logger: Logger;
  dataSource: DataSource;
}

export function createApp(deps: IAppDependencies): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '16kb' }));

  app.use(
    createHealthRouter({
      checkReadiness: async () => {
        await deps.dataSource.query('SELECT 1');
      },
    }),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));
  return app;
}
