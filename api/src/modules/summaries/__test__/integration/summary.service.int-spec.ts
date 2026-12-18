import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { Poll } from '../../../polling/entities/poll.entity.js';
import { Summary } from '../../entities/summary.entity.js';
import { SummaryStatus } from '../../enums/summary-status.enum.js';
import { LlmPermanentError, LlmTransientError, LlmUnusableResponseError } from '../../errors/llm.errors.js';
import { seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';
import {
  createListingSourceMock,
  listedResult,
  type IListingSourceMock,
} from '../../../../../test/mocks/listing-source.mock.js';
import { createSummarizerMock, type ISummarizerMock } from '../../../../../test/mocks/summarizer.mock.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';

const LEASE_SECONDS = 60;

describe('SummaryService', () => {
  let dataSource: DataSource;
  let listingSource: IListingSourceMock;
  let summarizer: ISummarizerMock;
  let container: IContainer;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    listingSource = createListingSourceMock();
    summarizer = createSummarizerMock();
    container = createIntegrationApp(dataSource, { listingSource, summarizer }).container;
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  /** Polls `id` twice (first listing, then a price change) and returns the queued summary. */
  async function produceChange(id = 'acme-crm', from = '$39/mo', to = '$29/mo'): Promise<Summary> {
    await seedCompetitor(dataSource, id);
    listingSource.fetchListing
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: from })))
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: to })));
    await container.pollerService.poll(id);
    await container.pollerService.poll(id);
    return dataSource.manager.findOneByOrFail(Summary, { competitorId: id });
  }

  async function runDueJobs(): Promise<void> {
    for (const job of await container.summaryService.claimDue(10, LEASE_SECONDS)) {
      await container.summaryService.process(job);
    }
  }

  function reload(summary: Summary): Promise<Summary> {
    return dataSource.manager.findOneByOrFail(Summary, { pollId: summary.pollId });
  }

  it('queues a pending summary with the field changes when a poll finds a change', async () => {
    const summary = await produceChange();

    expect(summary).toMatchObject({
      status: SummaryStatus.Pending,
      request: { title: 'Acme CRM', changes: [{ field: 'price', before: '$39/mo', after: '$29/mo' }] },
    });
  });

  it('queues nothing for first or unchanged polls', async () => {
    await seedCompetitor(dataSource, 'acme-crm');
    listingSource.fetchListing.mockResolvedValue(listedResult(makeRawListing()));

    await container.pollerService.poll('acme-crm');
    await container.pollerService.poll('acme-crm');

    expect(await dataSource.manager.count(Summary)).toBe(0);
  });

  it('stores the LLM answer as ready', async () => {
    const summary = await produceChange();
    summarizer.summarize.mockResolvedValue('Price dropped from $39/mo to $29/mo.');

    await runDueJobs();

    expect(await reload(summary)).toMatchObject({
      status: SummaryStatus.Ready,
      text: 'Price dropped from $39/mo to $29/mo.',
    });
  });

  it('reuses a cached summary for the same change without calling the LLM again', async () => {
    summarizer.summarize.mockResolvedValue('Price dropped.');
    await produceChange('acme-crm');
    await runDueJobs();

    const second = await produceChange('acme-copy');
    await runDueJobs();

    expect(summarizer.summarize).toHaveBeenCalledTimes(1);
    expect(await reload(second)).toMatchObject({ status: SummaryStatus.Ready, text: 'Price dropped.' });
  });

  it('keeps the summary pending and schedules a retry after a transient failure', async () => {
    const summary = await produceChange();
    summarizer.summarize.mockRejectedValue(new LlmTransientError('LLM answered HTTP 500'));

    await runDueJobs();

    const after = await reload(summary);
    expect(after).toMatchObject({
      status: SummaryStatus.Pending,
      attempts: 1,
      error: 'LLM answered HTTP 500',
    });
    expect(after.nextAttemptAt?.getTime()).toBeGreaterThan(Date.now());
  });

  it('marks the summary failed after the last attempt', async () => {
    const summary = await produceChange();
    summarizer.summarize.mockRejectedValue(new LlmTransientError('timeout'));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await dataSource.query(`UPDATE summaries SET next_attempt_at = now()`);
      await runDueJobs();
    }

    expect(await reload(summary)).toMatchObject({ status: SummaryStatus.Failed, attempts: 3, text: null });
  });

  it('marks the summary failed at once on a permanent error', async () => {
    const summary = await produceChange();
    summarizer.summarize.mockRejectedValue(new LlmPermanentError('LLM answered HTTP 401'));

    await runDueJobs();

    expect(await reload(summary)).toMatchObject({ status: SummaryStatus.Failed, attempts: 1 });
  });

  it('marks the summary unusable when the LLM answer cannot be shown', async () => {
    const summary = await produceChange();
    summarizer.summarize.mockRejectedValue(new LlmUnusableResponseError('LLM returned an empty answer'));

    await runDueJobs();

    expect(await reload(summary)).toMatchObject({ status: SummaryStatus.Unusable });
  });

  it('never loses the poll when the LLM fails', async () => {
    await produceChange();
    summarizer.summarize.mockRejectedValue(new LlmPermanentError('down'));

    await runDueJobs();

    expect(await dataSource.manager.count(Poll)).toBe(2);
  });

  it('does not hand out a summary whose lease is still held', async () => {
    await produceChange();

    await container.summaryService.claimDue(10, LEASE_SECONDS);

    expect(await container.summaryService.claimDue(10, LEASE_SECONDS)).toEqual([]);
  });
});
