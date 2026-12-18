import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { SourceStatus } from '../../../competitors/enums/source-status.enum.js';
import { Poll } from '../../entities/poll.entity.js';
import { ListingVersion } from '../../entities/listing-version.entity.js';
import { PollOutcome } from '../../enums/poll-outcome.enum.js';
import { findCompetitor, seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';
import {
  createListingSourceMock,
  listedResult,
  NOT_LISTED_RESULT,
  TIMEOUT_RESULT,
  type IListingSourceMock,
} from '../../../../../test/mocks/listing-source.mock.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';

const ID = 'acme-crm';

describe('PollerService', () => {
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
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function pollWith(body: Record<string, unknown>): Promise<string> {
    listingSource.fetchListing.mockResolvedValueOnce(listedResult(body));
    return container.pollerService.poll(ID);
  }

  function polls(): Promise<Poll[]> {
    return dataSource.manager.find(Poll, { where: { competitorId: ID }, order: { id: 'ASC' } });
  }

  it('stores the first listing as a version and a first poll', async () => {
    expect(await pollWith(makeRawListing())).toBe(PollOutcome.First);

    expect(await dataSource.manager.count(ListingVersion)).toBe(1);
    expect((await polls())[0]).toMatchObject({ outcome: PollOutcome.First, error: null });
  });

  it('stores an unchanged poll without a new version when only format and noise differ', async () => {
    await pollWith(makeRawListing());

    const outcome = await pollWith(
      makeRawListing({ price: 'USD 39 per month', description: 'Track leads &amp; deals in one place.\n' }),
    );

    expect(outcome).toBe(PollOutcome.Unchanged);
    expect(await dataSource.manager.count(ListingVersion)).toBe(1);
    expect(await dataSource.manager.count(Poll)).toBe(2);
  });

  it('stores a changed poll that points at the new and the previous version', async () => {
    await pollWith(makeRawListing());

    expect(await pollWith(makeRawListing({ price: '$29/mo' }))).toBe(PollOutcome.Changed);

    const [first, changed] = await polls();
    expect(changed).toMatchObject({ outcome: PollOutcome.Changed, previousVersionId: first?.versionId });
    expect(changed?.versionId).not.toBe(first?.versionId);
  });

  it('sets lastChangedAt only on a change', async () => {
    await pollWith(makeRawListing());
    expect((await findCompetitor(dataSource, ID)).lastChangedAt).toBeNull();

    await pollWith(makeRawListing({ price: '$29/mo' }));

    expect((await findCompetitor(dataSource, ID)).lastChangedAt).toBeInstanceOf(Date);
  });

  it('stores an incomplete poll without comparing, so a missing field is not a change', async () => {
    await pollWith(makeRawListing());

    expect(await pollWith(makeRawListing({ price: null }))).toBe(PollOutcome.Incomplete);
    expect(await pollWith(makeRawListing())).toBe(PollOutcome.Unchanged);
  });

  it('stores a not_listed poll and marks the competitor not listed on a 404', async () => {
    listingSource.fetchListing.mockResolvedValueOnce(NOT_LISTED_RESULT);

    expect(await container.pollerService.poll(ID)).toBe(PollOutcome.NotListed);
    expect((await findCompetitor(dataSource, ID)).sourceStatus).toBe(SourceStatus.NotListed);
  });

  it('compares a relisted competitor with its last listing before it disappeared', async () => {
    await pollWith(makeRawListing());
    listingSource.fetchListing.mockResolvedValueOnce(NOT_LISTED_RESULT);
    await container.pollerService.poll(ID);

    expect(await pollWith(makeRawListing())).toBe(PollOutcome.Unchanged);
    expect((await findCompetitor(dataSource, ID)).sourceStatus).toBe(SourceStatus.Listed);
  });

  it('stores a failed poll with the reason and schedules a retry sooner than the interval', async () => {
    listingSource.fetchListing.mockResolvedValueOnce(TIMEOUT_RESULT);

    expect(await container.pollerService.poll(ID)).toBe(PollOutcome.Failed);

    const competitor = await findCompetitor(dataSource, ID);
    const delaySeconds = (competitor.nextPollAt.getTime() - Date.now()) / 1_000;
    expect((await polls())[0]?.error).toMatch(/^timeout/);
    expect(delaySeconds).toBeGreaterThan(50);
    expect(delaySeconds).toBeLessThanOrEqual(60);
  });

  it('keeps an unverified competitor unverified after a failed poll', async () => {
    await seedCompetitor(dataSource, 'new-co', { sourceStatus: SourceStatus.Unverified });
    listingSource.fetchListing.mockResolvedValueOnce(TIMEOUT_RESULT);

    await container.pollerService.poll('new-co');

    expect((await findCompetitor(dataSource, 'new-co')).sourceStatus).toBe(SourceStatus.Unverified);
  });

  it('schedules the next poll one interval later after a successful poll', async () => {
    await pollWith(makeRawListing());

    const competitor = await findCompetitor(dataSource, ID);
    const delaySeconds = (competitor.nextPollAt.getTime() - Date.now()) / 1_000;
    expect(delaySeconds).toBeGreaterThan(890);
    expect(competitor.pollLeaseUntil).toBeNull();
  });

  it('skips a competitor removed while it was being fetched', async () => {
    await dataSource.query(`UPDATE competitors SET removed_at = now() WHERE id = $1`, [ID]);

    expect(await pollWith(makeRawListing())).toBe('skipped');
    expect(await dataSource.manager.count(Poll)).toBe(0);
  });
});

describe('CompetitorScheduleService.claimDue', () => {
  let dataSource: DataSource;
  let container: IContainer;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    container = createIntegrationApp(dataSource, { listingSource: createListingSourceMock() }).container;
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('claims due, active, unleased competitors only', async () => {
    await seedCompetitor(dataSource, 'due');
    await seedCompetitor(dataSource, 'later', { nextPollAt: new Date(Date.now() + 60_000) });
    await seedCompetitor(dataSource, 'removed', { removedAt: new Date() });

    expect(await container.scheduleService.claimDue(10)).toEqual(['due']);
  });

  it('does not hand the same competitor out twice while its lease is held', async () => {
    await seedCompetitor(dataSource, 'due');

    await container.scheduleService.claimDue(10);

    expect(await container.scheduleService.claimDue(10)).toEqual([]);
  });
});
