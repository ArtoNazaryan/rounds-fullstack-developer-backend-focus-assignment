import type { Express } from 'express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { PollOutcome } from '../../enums/poll-outcome.enum.js';
import type { ISnapshotDto } from '../../interfaces/snapshot-dto.interfaces.js';
import { seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';
import {
  createListingSourceMock,
  listedResult,
  TIMEOUT_RESULT,
  type IListingSourceMock,
} from '../../../../../test/mocks/listing-source.mock.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';

const ID = 'acme-crm';

describe('GET /api/competitors/:id/snapshots', () => {
  let dataSource: DataSource;
  let listingSource: IListingSourceMock;
  let container: IContainer;
  let app: Express;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    listingSource = createListingSourceMock();
    ({ app, container } = createIntegrationApp(dataSource, { listingSource }));
    await seedCompetitor(dataSource, ID);

    listingSource.fetchListing
      .mockResolvedValueOnce(listedResult(makeRawListing()))
      .mockResolvedValueOnce(TIMEOUT_RESULT)
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: '$29/mo' })));
    for (let poll = 0; poll < 3; poll += 1) await container.pollerService.poll(ID);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('returns every poll newest first', async () => {
    const response = await request(app).get(`/api/competitors/${ID}/snapshots`);

    expect(response.status).toBe(200);
    expect(response.body.map((snapshot: ISnapshotDto) => snapshot.outcome)).toEqual([
      PollOutcome.Changed,
      PollOutcome.Failed,
      PollOutcome.First,
    ]);
  });

  it('includes the listing fields and changed=true on a changed poll', async () => {
    const [changed] = (await request(app).get(`/api/competitors/${ID}/snapshots`)).body as ISnapshotDto[];

    expect(changed).toMatchObject({
      title: 'Acme CRM',
      tagline: 'Simple CRM for small teams',
      price: '$29/mo',
      description: 'Track leads & deals in one place.',
      changed: true,
      summary: null,
      summaryStatus: 'pending',
      error: null,
    });
    expect(Date.parse(changed?.fetchedAt ?? '')).not.toBeNaN();
  });

  it('returns a failed poll with null listing fields and the reason', async () => {
    const failed = (await request(app).get(`/api/competitors/${ID}/snapshots`)).body[1] as ISnapshotDto;

    expect(failed).toMatchObject({
      summaryStatus: null,
      title: null,
      price: null,
      changed: false,
      error: expect.stringMatching(/^timeout/),
    });
  });

  it('pages with limit and before', async () => {
    const firstPage = (await request(app).get(`/api/competitors/${ID}/snapshots?limit=2`))
      .body as ISnapshotDto[];
    const nextPage = (
      await request(app).get(`/api/competitors/${ID}/snapshots?limit=2&before=${firstPage[1]?.id}`)
    ).body as ISnapshotDto[];

    expect(firstPage).toHaveLength(2);
    expect(nextPage.map((snapshot) => snapshot.outcome)).toEqual([PollOutcome.First]);
  });

  it('explains every missing summary with a reason', async () => {
    const snapshots = (await request(app).get(`/api/competitors/${ID}/snapshots`)).body as ISnapshotDto[];

    expect(snapshots.map((snapshot) => snapshot.summaryUnavailableReason)).toEqual([
      'generating',
      'no_listing',
      'first_snapshot',
    ]);
  });

  it('lists the field changes on a changed poll', async () => {
    const [changed, failed] = (await request(app).get(`/api/competitors/${ID}/snapshots`))
      .body as ISnapshotDto[];

    expect(changed?.changes).toEqual([{ field: 'price', before: '$39/mo', after: '$29/mo' }]);
    expect(failed?.changes).toEqual([]);
  });

  it('returns 404 not_tracked for an untracked competitor', async () => {
    const response = await request(app).get('/api/competitors/nobody/snapshots');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: 'not_tracked' } });
  });

  it('returns 400 invalid_query for a bad limit', async () => {
    const response = await request(app).get(`/api/competitors/${ID}/snapshots?limit=0`);

    expect(response.status).toBe(400);
  });
});
