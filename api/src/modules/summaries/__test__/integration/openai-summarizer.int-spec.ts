import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ListingField } from '../../../source/enums/listing-field.enum.js';
import { LlmPermanentError, LlmTransientError, LlmUnusableResponseError } from '../../errors/llm.errors.js';
import { OpenAiSummarizer } from '../../services/openai-summarizer.service.js';
import {
  sendJson,
  startFakeHttpServer,
  type IFakeHttpServer,
} from '../../../../../test/utils/fake-http-server.js';
import { sendCompletion } from '../../../../../test/utils/fake-openai.js';

const REQUEST = {
  competitorId: 'acme-crm',
  title: 'Acme CRM',
  changes: [{ field: ListingField.Price, before: '$39/mo', after: '$29/mo' }],
};

describe('OpenAiSummarizer', () => {
  let server: IFakeHttpServer;
  let summarizer: OpenAiSummarizer;

  beforeAll(async () => {
    server = await startFakeHttpServer();
    summarizer = new OpenAiSummarizer({
      baseUrl: `${server.baseUrl}/v1`,
      apiKey: 'test-key',
      model: 'test-model',
      timeoutMs: 300,
    });
  });

  afterAll(async () => {
    await server.close();
  });

  it('returns the trimmed answer', async () => {
    server.respondWith((_req, res) =>
      sendCompletion(res, '  Acme CRM dropped its price from $39/mo to $29/mo. '),
    );

    expect(await summarizer.summarize(REQUEST)).toBe('Acme CRM dropped its price from $39/mo to $29/mo.');
  });

  it('calls the chat completions endpoint once, without SDK retries', async () => {
    const before = server.requests.length;
    server.respondWith((_req, res) => sendJson(res, 500, { error: { message: 'boom' } }));

    await summarizer.summarize(REQUEST).catch(() => undefined);

    expect(server.requests.slice(before)).toEqual(['/v1/chat/completions']);
  });

  it.each([
    ['an empty answer', (): string => '   '],
    ['an answer far too long', (): string => 'word '.repeat(200)],
  ])('rejects %s as unusable', async (_case, content) => {
    server.respondWith((_req, res) => sendCompletion(res, content()));

    await expect(summarizer.summarize(REQUEST)).rejects.toBeInstanceOf(LlmUnusableResponseError);
  });

  it('rejects an answer cut off by the token limit as unusable', async () => {
    server.respondWith((_req, res) => sendCompletion(res, 'Acme CRM dropped its', 'length'));

    await expect(summarizer.summarize(REQUEST)).rejects.toBeInstanceOf(LlmUnusableResponseError);
  });

  it.each([500, 503, 429])('treats HTTP %i as transient', async (status) => {
    server.respondWith((_req, res) => sendJson(res, status, { error: { message: 'try later' } }));

    await expect(summarizer.summarize(REQUEST)).rejects.toBeInstanceOf(LlmTransientError);
  });

  it.each([400, 401, 404])('treats HTTP %i as permanent', async (status) => {
    server.respondWith((_req, res) => sendJson(res, status, { error: { message: 'bad request' } }));

    await expect(summarizer.summarize(REQUEST)).rejects.toBeInstanceOf(LlmPermanentError);
  });

  it('treats a slow answer as a transient timeout', async () => {
    server.respondWith((_req, res) => {
      setTimeout(() => sendCompletion(res, 'late'), 1_000);
    });

    await expect(summarizer.summarize(REQUEST)).rejects.toMatchObject({
      name: 'LlmTransientError',
      message: expect.stringContaining('300ms'),
    });
  });
});
