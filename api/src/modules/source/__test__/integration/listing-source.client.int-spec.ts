import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FetchFailureReason } from '../../enums/fetch-failure-reason.enum.js';
import { FetchOutcome } from '../../enums/fetch-outcome.enum.js';
import { ListingSourceClient } from '../../services/listing-source.client.js';
import { RateLimiter } from '../../services/rate-limiter.service.js';
import {
  sendJson,
  startFakeHttpServer,
  type IFakeHttpServer,
} from '../../../../../test/utils/fake-http-server.js';
import { createTestLogger } from '../../../../../test/utils/test-logger.js';

const TIMEOUT_MS = 300;

describe('ListingSourceClient', () => {
  let server: IFakeHttpServer;
  let client: ListingSourceClient;

  beforeAll(async () => {
    server = await startFakeHttpServer();
    client = new ListingSourceClient(
      { baseUrl: server.baseUrl, timeoutMs: TIMEOUT_MS, maxRateLimitRetries: 2 },
      new RateLimiter({ ratePerSecond: 1_000 }),
      createTestLogger(),
    );
  });

  afterAll(async () => {
    await server.close();
  });

  it('returns the parsed body, noise included, for a 200', async () => {
    server.respondWith((_req, res) => sendJson(res, 200, { title: 'Acme CRM', requestId: 'r-1' }));

    const result = await client.fetchListing('acme-crm');

    expect(result).toEqual({ outcome: FetchOutcome.Listed, body: { title: 'Acme CRM', requestId: 'r-1' } });
  });

  it('requests the URL-encoded id under /listings', async () => {
    server.respondWith((_req, res) => sendJson(res, 404, { error: 'not_found' }));

    await client.fetchListing('a b/c');

    expect(server.requests.at(-1)).toBe('/listings/a%20b%2Fc');
  });

  it('reports not_listed for a 404', async () => {
    server.respondWith((_req, res) => sendJson(res, 404, { error: 'not_found' }));

    expect(await client.fetchListing('ghost')).toEqual({ outcome: FetchOutcome.NotListed });
  });

  it('waits out a 429 and retries the same request', async () => {
    let calls = 0;
    server.respondWith((_req, res) => {
      calls += 1;
      if (calls === 1) sendJson(res, 429, { error: 'rate_limited' }, { 'retry-after': '0' });
      else sendJson(res, 200, { title: 'Acme CRM' });
    });

    const result = await client.fetchListing('acme-crm');

    expect(result.outcome).toBe(FetchOutcome.Listed);
    expect(calls).toBe(2);
  });

  it('gives up as rate_limited after the retry budget', async () => {
    let calls = 0;
    server.respondWith((_req, res) => {
      calls += 1;
      sendJson(res, 429, { error: 'rate_limited' }, { 'retry-after': '0' });
    });

    const result = await client.fetchListing('acme-crm');

    expect(result).toMatchObject({ outcome: FetchOutcome.RateLimited });
    expect(calls).toBe(3);
  });

  it('reports a server_error with the start of a non-JSON body', async () => {
    server.respondWith((_req, res) =>
      res.writeHead(502, { 'content-type': 'text/html' }).end('<html><h1>502 Bad Gateway</h1></html>'),
    );

    const result = await client.fetchListing('acme-crm');

    expect(result).toMatchObject({
      outcome: FetchOutcome.Failed,
      reason: FetchFailureReason.ServerError,
      httpStatus: 502,
      detail: expect.stringContaining('502 Bad Gateway'),
    });
  });

  it('reports invalid_body when a 200 is not a JSON object', async () => {
    server.respondWith((_req, res) => res.writeHead(200).end('[1, 2]'));

    expect(await client.fetchListing('acme-crm')).toMatchObject({
      outcome: FetchOutcome.Failed,
      reason: FetchFailureReason.InvalidBody,
    });
  });

  it('times out when the source never answers', async () => {
    server.respondWith(() => {
      // Leave the request open, like the source's "no response" mode.
    });

    expect(await client.fetchListing('acme-crm')).toMatchObject({
      outcome: FetchOutcome.Failed,
      reason: FetchFailureReason.Timeout,
    });
  });

  it('reports a network failure when nothing listens', async () => {
    const offline = new ListingSourceClient(
      { baseUrl: 'http://127.0.0.1:1', timeoutMs: TIMEOUT_MS, maxRateLimitRetries: 0 },
      new RateLimiter({ ratePerSecond: 1_000 }),
      createTestLogger(),
    );

    expect(await offline.fetchListing('acme-crm')).toMatchObject({
      outcome: FetchOutcome.Failed,
      reason: FetchFailureReason.Network,
    });
  });
});
