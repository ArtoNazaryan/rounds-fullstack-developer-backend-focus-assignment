import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DataSource } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../../app.js';
import type { IContainer } from '../../../../container.js';
import { EventType } from '../../enums/event-type.enum.js';
import type { IAppEvent } from '../../interfaces/app-event.interfaces.js';
import { EventPublisher } from '../../services/event-publisher.service.js';
import { seedCompetitor } from '../../../../../test/factories/competitor.factory.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';
import { createListingSourceMock, listedResult } from '../../../../../test/mocks/listing-source.mock.js';
import { createIntegrationApp } from '../../../../../test/utils/create-integration-app.js';
import { createTestDataSource, resetDatabase } from '../../../../../test/utils/test-database.js';
import { createTestLogger } from '../../../../../test/utils/test-logger.js';
import { waitFor } from '../../../../../test/utils/wait-for.js';

describe('live events', () => {
  let dataSource: DataSource;
  let container: IContainer;
  let unsubscribe: (() => void) | undefined;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
    await resetDatabase(dataSource);
    const listingSource = createListingSourceMock();
    listingSource.fetchListing.mockResolvedValue(listedResult(makeRawListing()));
    container = createIntegrationApp(dataSource, { listingSource }).container;
    await container.eventListener.start();
  });

  afterEach(() => {
    unsubscribe?.();
  });

  afterAll(async () => {
    await container.eventListener.stop();
    await dataSource.destroy();
  });

  function collectEvents(): IAppEvent[] {
    const received: IAppEvent[] = [];
    unsubscribe = container.eventListener.subscribe((event) => received.push(event));
    return received;
  }

  it('delivers an event published in a committed transaction', async () => {
    const received = collectEvents();

    await dataSource.transaction((manager) =>
      new EventPublisher().publish(manager, { type: EventType.PollRecorded, competitorId: 'acme-crm' }),
    );

    await waitFor(() => received.length > 0);
    expect(received).toEqual([{ type: EventType.PollRecorded, competitorId: 'acme-crm' }]);
  });

  it('drops an event whose transaction rolls back', async () => {
    const received = collectEvents();

    await dataSource
      .transaction(async (manager) => {
        await new EventPublisher().publish(manager, { type: EventType.PollRecorded, competitorId: 'ghost' });
        throw new Error('rollback');
      })
      .catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(received).toEqual([]);
  });

  it('publishes poll.recorded when a poll is stored', async () => {
    const received = collectEvents();
    await seedCompetitor(dataSource, 'acme-crm');

    await container.pollerService.poll('acme-crm');

    await waitFor(() => received.length > 0);
    expect(received[0]).toEqual({ type: EventType.PollRecorded, competitorId: 'acme-crm' });
  });

  it('streams events to SSE clients on /api/events', async () => {
    const app = createApp({ logger: createTestLogger(), dataSource, container });
    const server: Server = await new Promise((resolve) => {
      const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });
    const { port } = server.address() as AddressInfo;
    const abort = new AbortController();

    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/events`, { signal: abort.signal });
      const body = response.body;
      if (!body) throw new Error('SSE response has no body');
      const reader = body.getReader();
      await waitFor(() => container.eventListener.subscriberCount > 0);

      await dataSource.transaction((manager) =>
        new EventPublisher().publish(manager, { type: EventType.SummaryUpdated, competitorId: 'acme-crm' }),
      );

      let text = '';
      while (!text.includes('summary.updated')) {
        const chunk = await reader.read();
        if (chunk.done) break;
        text += new TextDecoder().decode(chunk.value);
      }
      expect(response.headers.get('content-type')).toBe('text/event-stream');
      expect(text).toContain(
        'event: summary.updated\ndata: {"type":"summary.updated","competitorId":"acme-crm"}',
      );
    } finally {
      abort.abort();
      server.closeAllConnections();
      server.close();
    }
  });
});
