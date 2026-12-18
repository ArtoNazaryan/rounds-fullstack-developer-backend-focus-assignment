import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { ListingVersion } from '../../../polling/entities/listing-version.entity.js';
import { Poll } from '../../../polling/entities/poll.entity.js';
import { Summary } from '../../../summaries/entities/summary.entity.js';
import { seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';
import {
  createListingSourceMock,
  listedResult,
  type IListingSourceMock,
} from '../../../../../test/mocks/listing-source.mock.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';

const ID = 'acme-crm';
const DAY_MS = 24 * 60 * 60 * 1_000;

describe('RetentionService', () => {
  let dataSource: DataSource;
  let listingSource: IListingSourceMock;
  let container: IContainer;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    listingSource = createListingSourceMock();
    container = createIntegrationApp(dataSource, { listingSource }).container;
    await seedCompetitor(dataSource, ID);

    // first ($39) -> changed ($29) -> unchanged, then age the first two polls past the window.
    listingSource.fetchListing
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: '$39/mo' })))
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: '$29/mo' })))
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: '$29/mo' })));
    for (let poll = 0; poll < 3; poll += 1) await container.pollerService.poll(ID);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function agePolls(count: number, days: number): Promise<void> {
    await dataSource.query(
      `UPDATE polls SET polled_at = polled_at - make_interval(days => $1)
        WHERE id IN (SELECT id FROM polls ORDER BY id LIMIT $2)`,
      [days, count],
    );
  }

  it('keeps everything inside the retention window', async () => {
    await agePolls(3, 89);

    expect(await container.retentionService.purge()).toEqual({ pollsDeleted: 0, versionsDeleted: 0 });
  });

  it('deletes polls older than the window, with their summaries', async () => {
    await agePolls(2, 91);

    const result = await container.retentionService.purge();

    expect(result.pollsDeleted).toBe(2);
    expect(await dataSource.manager.count(Poll)).toBe(1);
    expect(await dataSource.manager.count(Summary)).toBe(0);
  });

  it('deletes versions no poll uses but keeps the latest one for the next comparison', async () => {
    await agePolls(3, 91);

    await container.retentionService.purge();

    const versions = await dataSource.manager.find(ListingVersion);
    expect(versions.map((version) => version.price)).toEqual(['$29/mo']);
  });

  it('still compares the next poll against the kept version', async () => {
    await agePolls(3, 91);
    await container.retentionService.purge(new Date(Date.now() + DAY_MS));
    listingSource.fetchListing.mockResolvedValueOnce(listedResult(makeRawListing({ price: '$29/mo' })));

    expect(await container.pollerService.poll(ID)).toBe('unchanged');
  });
});
