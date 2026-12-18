import type { Logger } from '../../../config/logger.js';
import { FetchFailureReason } from '../enums/fetch-failure-reason.enum.js';
import { FetchOutcome } from '../enums/fetch-outcome.enum.js';
import { RequestPriority } from '../enums/request-priority.enum.js';
import { parseRetryAfterMs } from '../helpers/retry-after.helper.js';
import type { IListingSource, IListingSourceClientOptions } from '../interfaces/listing-source.interfaces.js';
import type { TSourceFetchResult } from '../types/source-fetch-result.types.js';
import type { RateLimiter } from './rate-limiter.service.js';

const DETAIL_MAX_CHARS = 200;

/** Talks to the listing source over HTTP, the way a scraper talks to a website it doesn't control. */
export class ListingSourceClient implements IListingSource {
  private readonly baseUrl: string;

  constructor(
    private readonly options: IListingSourceClientOptions,
    private readonly rateLimiter: RateLimiter,
    private readonly logger: Logger,
  ) {
    this.baseUrl = options.baseUrl.endsWith('/') ? options.baseUrl : `${options.baseUrl}/`;
  }

  async fetchListing(
    competitorId: string,
    priority: RequestPriority = RequestPriority.Normal,
  ): Promise<TSourceFetchResult> {
    let result: TSourceFetchResult = { outcome: FetchOutcome.RateLimited, retryAfterMs: 0 };

    for (let attempt = 0; attempt <= this.options.maxRateLimitRetries; attempt += 1) {
      await this.rateLimiter.acquire(priority);
      result = await this.requestOnce(competitorId);
      if (result.outcome !== FetchOutcome.RateLimited) return result;

      // Our budget is below the source's limit, so a 429 means someone else shares it: everyone waits.
      this.logger.warn(
        { competitorId, retryAfterMs: result.retryAfterMs, attempt },
        '[ListingSourceClient] rate limited by source; pausing all requests',
      );
      this.rateLimiter.pauseUntil(Date.now() + result.retryAfterMs);
    }
    return result;
  }

  private async requestOnce(competitorId: string): Promise<TSourceFetchResult> {
    const url = new URL(`listings/${encodeURIComponent(competitorId)}`, this.baseUrl);
    // One deadline covers both the headers and the body: the source can stall on either.
    const signal = AbortSignal.timeout(this.options.timeoutMs);

    try {
      const response = await fetch(url, { signal, headers: { accept: 'application/json' } });
      const text = await response.text();
      return this.toResult(response, text);
    } catch (error) {
      return this.toTransportFailure(error);
    }
  }

  private toResult(response: Response, text: string): TSourceFetchResult {
    if (response.status === 200) return this.parseListedBody(text);
    if (response.status === 404) return { outcome: FetchOutcome.NotListed };
    if (response.status === 429) {
      return {
        outcome: FetchOutcome.RateLimited,
        retryAfterMs: parseRetryAfterMs(response.headers.get('retry-after')),
      };
    }

    const reason =
      response.status >= 500 ? FetchFailureReason.ServerError : FetchFailureReason.UnexpectedStatus;
    return {
      outcome: FetchOutcome.Failed,
      reason,
      detail: `HTTP ${response.status}: ${text.trim().slice(0, DETAIL_MAX_CHARS) || '(empty body)'}`,
      httpStatus: response.status,
    };
  }

  private parseListedBody(text: string): TSourceFetchResult {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return this.invalidBody('response is not JSON');
    }
    if (!isPlainObject(body)) return this.invalidBody('response is not a JSON object');
    return { outcome: FetchOutcome.Listed, body };
  }

  private invalidBody(detail: string): TSourceFetchResult {
    return { outcome: FetchOutcome.Failed, reason: FetchFailureReason.InvalidBody, detail, httpStatus: 200 };
  }

  private toTransportFailure(error: unknown): TSourceFetchResult {
    const isTimeout = error instanceof DOMException && error.name === 'TimeoutError';
    return {
      outcome: FetchOutcome.Failed,
      reason: isTimeout ? FetchFailureReason.Timeout : FetchFailureReason.Network,
      detail: isTimeout
        ? `no complete response within ${this.options.timeoutMs}ms`
        : error instanceof Error
          ? error.message
          : String(error),
      httpStatus: null,
    };
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
