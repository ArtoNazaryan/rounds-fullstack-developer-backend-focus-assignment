import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/api-error';
import { request } from '../../api/http-client';

function stubFetch(status: number, body: string): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body || null, { status })),
  );
}

describe('request', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the parsed JSON body on success', async () => {
    stubFetch(200, '[{"id":"acme-crm"}]');

    expect(await request('/api/competitors')).toEqual([{ id: 'acme-crm' }]);
  });

  it('returns null for an empty 204 body', async () => {
    stubFetch(204, '');

    expect(await request('/api/competitors/acme-crm')).toBeNull();
  });

  it('turns an API error body into an ApiError with its code and message', async () => {
    stubFetch(422, '{"error":{"code":"unknown_at_source","message":"Not listed"}}');

    await expect(request('/api/competitors')).rejects.toMatchObject({
      status: 422,
      code: 'unknown_at_source',
      message: 'Not listed',
    });
  });

  it('falls back to a generic ApiError for a non-JSON failure', async () => {
    stubFetch(502, '<html>Bad Gateway</html>');

    await expect(request('/api/competitors')).rejects.toBeInstanceOf(ApiError);
  });
});
