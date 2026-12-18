import cors from 'cors';
import express, { type Express } from 'express';
import type { DataSource } from 'typeorm';
import { createErrorHandler, notFoundHandler } from './common/http/error-handler.middleware.js';
import type { Logger } from './config/logger.js';
import type { IContainer } from './container.js';
import { createCompetitorRouter } from './modules/competitors/routes/competitor.routes.js';
import { createHealthRouter } from './modules/health/routes/health.routes.js';
import { createSnapshotRouter } from './modules/polling/routes/snapshot.routes.js';
import { createLlmUsageRouter } from './modules/summaries/routes/llm-usage.routes.js';
import { createEventsRouter } from './modules/events/routes/events.routes.js';

export interface IAppDependencies {
  logger: Logger;
  dataSource: DataSource;
  container: IContainer;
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
  app.use(createCompetitorRouter(deps.container.competitorController));
  app.use(createSnapshotRouter(deps.container.snapshotController));
  app.use(createLlmUsageRouter(deps.container.llmUsageController));
  app.use(createEventsRouter(deps.container.eventListener));

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));
  return app;
}
