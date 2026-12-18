import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../../app.js';
import type { IContainer } from '../../../../container.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createListingSourceMock } from '../../../../../test/mocks/listing-source.mock.js';
import { createTestDataSource } from '../../../../../test/utils/test-database.js';
import { createTestLogger } from '../../../../../test/utils/test-logger.js';

describe('health routes', () => {
  let dataSource: DataSource;
  let container: IContainer;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
    container = createIntegrationApp(dataSource, { listingSource: createListingSourceMock() }).container;
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('returns ok on /healthz', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource, container })).get(
      '/healthz',
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns ok on /readyz when the database answers', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource, container })).get(
      '/readyz',
    );

    expect(response.status).toBe(200);
  });

  it('returns 503 on /readyz when the database query fails', async () => {
    const brokenDataSource = { query: () => Promise.reject(new Error('down')) } satisfies Partial<DataSource>;
    // A full DataSource is not needed: readiness only calls query().
    const app = createApp({
      logger: createTestLogger(),
      dataSource: brokenDataSource as unknown as DataSource,
      container,
    });

    const response = await request(app).get('/readyz');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable' });
  });

  it('returns route_not_found for unknown routes', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource, container })).get(
      '/nope',
    );

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'route_not_found' } });
  });
});
