import type { Express } from 'express';
import type { DataSource } from 'typeorm';
import { createApp } from '../../src/app.js';
import { loadAppConfig } from '../../src/config/app-config.js';
import { createContainer, type IContainer, type IContainerOverrides } from '../../src/container.js';
import { createSummarizerMock } from '../mocks/summarizer.mock.js';
import { createTestLogger } from './test-logger.js';

export interface IIntegrationApp {
  app: Express;
  container: IContainer;
}

/** The real app on the test database, with external I/O replaced through the container's ports. */
export function createIntegrationApp(
  dataSource: DataSource,
  overrides: IContainerOverrides,
): IIntegrationApp {
  const logger = createTestLogger();
  // The LLM is always replaced: no spec may reach a real (or paid) model by accident.
  const container = createContainer(dataSource, loadAppConfig(), logger, {
    summarizer: createSummarizerMock(),
    ...overrides,
  });
  return { app: createApp({ logger, dataSource, container }), container };
}
