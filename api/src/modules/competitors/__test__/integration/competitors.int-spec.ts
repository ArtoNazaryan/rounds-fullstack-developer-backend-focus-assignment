import type { Express } from 'express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { SourceStatus } from '../../enums/source-status.enum.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';
import {
  createListingSourceMock,
  listedResult,
  NOT_LISTED_RESULT,
  TIMEOUT_RESULT,
  type IListingSourceMock,
} from '../../../../../test/mocks/listing-source.mock.js';

const ACME_BODY = { title: 'Acme CRM', tagline: 'Simple CRM', price: '$39/mo', description: 'Track leads.' };

describe('competitors API', () => {
  let dataSource: DataSource;
  let listingSource: IListingSourceMock;
  let app: Express;
  let container: IContainer;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    listingSource = createListingSourceMock();
    listingSource.fetchListing.mockResolvedValue(listedResult(ACME_BODY));
    ({ app, container } = createIntegrationApp(dataSource, { listingSource }));
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  describe('POST /api/competitors', () => {
    it('tracks an id the source lists and returns 201', async () => {
      const response = await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: 'acme-crm',
        sourceStatus: SourceStatus.Listed,
        everListed: true,
      });
    });

    it('rejects an id the source answers 404 for with unknown_at_source', async () => {
      listingSource.fetchListing.mockResolvedValue(NOT_LISTED_RESULT);

      const response = await request(app).post('/api/competitors').send({ id: 'acme-crn' });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ error: { code: 'unknown_at_source' } });
      expect((await request(app).get('/api/competitors')).body).toEqual([]);
    });

    it('tracks the id as unverified when the source cannot answer', async () => {
      listingSource.fetchListing.mockResolvedValue(TIMEOUT_RESULT);

      const response = await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: 'acme-crm',
        sourceStatus: SourceStatus.Unverified,
        everListed: false,
      });
    });

    it('returns 409 already_tracked without asking the source again', async () => {
      await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      const response = await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ error: { code: 'already_tracked' } });
      expect(listingSource.fetchListing).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['a missing id', {}],
      ['an empty id', { id: '  ' }],
      ['an id with a slash', { id: 'acme/crm' }],
    ])('returns 400 invalid_id for %s', async (_case, body) => {
      const response = await request(app).post('/api/competitors').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'invalid_id' } });
    });

    it('returns 400 malformed_json for a broken body', async () => {
      const response = await request(app)
        .post('/api/competitors')
        .set('content-type', 'application/json')
        .send('{"id":');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'malformed_json' } });
    });
  });

  describe('GET /api/competitors', () => {
    it('lists tracked competitors in the order they were added', async () => {
      await request(app).post('/api/competitors').send({ id: 'acme-crm' });
      await request(app).post('/api/competitors').send({ id: 'ferry-pay' });

      const response = await request(app).get('/api/competitors');

      expect(response.status).toBe(200);
      expect(response.body.map((competitor: { id: string }) => competitor.id)).toEqual([
        'acme-crm',
        'ferry-pay',
      ]);
    });
  });

  describe('GET /api/competitors recent-change and source fields', () => {
    const HOUR_MS = 60 * 60 * 1_000;

    it('flags a competitor that changed within the last 24 hours', async () => {
      await seedCompetitor(dataSource, 'recent', { lastChangedAt: new Date(Date.now() - HOUR_MS) });
      await seedCompetitor(dataSource, 'stale', { lastChangedAt: new Date(Date.now() - 25 * HOUR_MS) });
      await seedCompetitor(dataSource, 'never');

      const response = await request(app).get('/api/competitors');

      const flags = Object.fromEntries(
        response.body.map((competitor: { id: string; changedInLast24h: boolean }) => [
          competitor.id,
          competitor.changedInLast24h,
        ]),
      );
      expect(flags).toEqual({ recent: true, stale: false, never: false });
    });

    it('shows an unverified id that then polls 404 as not listed and never listed', async () => {
      listingSource.fetchListing
        .mockResolvedValueOnce(TIMEOUT_RESULT)
        .mockResolvedValueOnce(NOT_LISTED_RESULT);
      await request(app).post('/api/competitors').send({ id: 'acme-crn' });
      await container.pollerService.poll('acme-crn');

      const [competitor] = (await request(app).get('/api/competitors')).body;

      expect(competitor).toMatchObject({ sourceStatus: SourceStatus.NotListed, everListed: false });
    });

    it('keeps everListed for a listed competitor that is delisted later', async () => {
      await request(app).post('/api/competitors').send({ id: 'acme-crm' });
      listingSource.fetchListing.mockResolvedValueOnce(NOT_LISTED_RESULT);
      await container.pollerService.poll('acme-crm');

      const [competitor] = (await request(app).get('/api/competitors')).body;

      expect(competitor).toMatchObject({ sourceStatus: SourceStatus.NotListed, everListed: true });
    });
  });

  describe('DELETE /api/competitors/:id', () => {
    it('stops tracking and returns 204', async () => {
      await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      const response = await request(app).delete('/api/competitors/acme-crm');

      expect(response.status).toBe(204);
      expect((await request(app).get('/api/competitors')).body).toEqual([]);
    });

    it('returns 404 not_tracked for an id that is not tracked', async () => {
      const response = await request(app).delete('/api/competitors/nobody');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ error: { code: 'not_tracked' } });
    });

    it('lets a removed competitor be tracked again', async () => {
      await request(app).post('/api/competitors').send({ id: 'acme-crm' });
      await request(app).delete('/api/competitors/acme-crm');

      const response = await request(app).post('/api/competitors').send({ id: 'acme-crm' });

      expect(response.status).toBe(201);
      expect((await request(app).get('/api/competitors')).body).toHaveLength(1);
    });
  });
});
