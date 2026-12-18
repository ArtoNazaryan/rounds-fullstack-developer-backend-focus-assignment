import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../../app.js';
import { createTestDataSource } from '../../../../../test/utils/test-database.js';
import { createTestLogger } from '../../../../../test/utils/test-logger.js';

describe('health routes', () => {
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('returns ok on /healthz', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource })).get('/healthz');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns ok on /readyz when the database answers', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource })).get('/readyz');

    expect(response.status).toBe(200);
  });

  it('returns 503 on /readyz when the database query fails', async () => {
    const brokenDataSource = { query: () => Promise.reject(new Error('down')) } satisfies Partial<DataSource>;
    // A full DataSource is not needed: readiness only calls query().
    const app = createApp({
      logger: createTestLogger(),
      dataSource: brokenDataSource as unknown as DataSource,
    });

    const response = await request(app).get('/readyz');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'unavailable' });
  });

  it('returns route_not_found for unknown routes', async () => {
    const response = await request(createApp({ logger: createTestLogger(), dataSource })).get('/nope');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'route_not_found' } });
  });
});
