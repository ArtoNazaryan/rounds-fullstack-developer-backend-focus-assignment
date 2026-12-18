import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../../../app.js';
import { createTestLogger } from '../../../../../test/utils/test-logger.js';

describe('health routes', () => {
  const app = createApp({ logger: createTestLogger() });

  it('returns ok on /healthz', async () => {
    const response = await request(app).get('/healthz');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns route_not_found for unknown routes', async () => {
    const response = await request(app).get('/nope');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'route_not_found' } });
  });
});
