import type { Express } from 'express';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { IContainer } from '../../../../container.js';
import { Summary } from '../../entities/summary.entity.js';
import { SummaryStatus } from '../../enums/summary-status.enum.js';
import { LlmTransientError } from '../../errors/llm.errors.js';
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

// LLM_DAILY_CAP=3 in .env.test
const CAP = 3;

describe('daily LLM cap', () => {
  let dataSource: DataSource;
  let listingSource: IListingSourceMock;
  let summarizer: ISummarizerMock;
  let container: IContainer;
  let app: Express;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
    listingSource = createListingSourceMock();
    summarizer = createSummarizerMock();
    summarizer.summarize.mockResolvedValue('A summary.');
    ({ app, container } = createIntegrationApp(dataSource, { listingSource, summarizer }));
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  /** One change per competitor, each to a different price, so no summary comes from the cache. */
  async function produceChanges(count: number): Promise<void> {
    for (let index = 0; index < count; index += 1) {
      await produceChange(`competitor-${index}`, `$${20 + index}/mo`);
    }
  }

  async function produceChange(id: string, newPrice: string): Promise<void> {
    await seedCompetitor(dataSource, id);
    listingSource.fetchListing
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: '$10/mo' })))
      .mockResolvedValueOnce(listedResult(makeRawListing({ price: newPrice })));
    await container.pollerService.poll(id);
    await container.pollerService.poll(id);
  }

  async function runDueJobs(): Promise<void> {
    for (const job of await container.summaryService.claimDue(20, 60)) {
      await container.summaryService.process(job);
    }
  }

  function countByStatus(status: SummaryStatus): Promise<number> {
    return dataSource.manager.countBy(Summary, { status });
  }

  it('marks summaries beyond the cap as cap_reached without calling the LLM', async () => {
    await produceChanges(CAP + 2);

    await runDueJobs();

    expect(summarizer.summarize).toHaveBeenCalledTimes(CAP);
    expect(await countByStatus(SummaryStatus.Ready)).toBe(CAP);
    expect(await countByStatus(SummaryStatus.CapReached)).toBe(2);
  });

  it('counts retries against the cap', async () => {
    summarizer.summarize.mockRejectedValueOnce(new LlmTransientError('timeout'));
    await produceChanges(CAP);

    await runDueJobs();
    await dataSource.query(`UPDATE summaries SET next_attempt_at = now() WHERE status = 'pending'`);
    await runDueJobs();

    expect(summarizer.summarize).toHaveBeenCalledTimes(CAP);
    expect(await countByStatus(SummaryStatus.CapReached)).toBe(1);
  });

  it('still serves cached summaries once the cap is reached', async () => {
    await produceChanges(CAP);
    await runDueJobs();

    // Same change as competitor-0 ($10/mo -> $20/mo), so the cache answers.
    await produceChange('copycat', '$20/mo');
    await runDueJobs();

    expect(await dataSource.manager.findOneByOrFail(Summary, { competitorId: 'copycat' })).toMatchObject({
      status: SummaryStatus.Ready,
    });
  });

  it('reports the day usage on GET /api/llm-usage', async () => {
    await produceChanges(2);
    await runDueJobs();

    const response = await request(app).get('/api/llm-usage');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      calls: 2,
      cap: CAP,
      day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  });
});
