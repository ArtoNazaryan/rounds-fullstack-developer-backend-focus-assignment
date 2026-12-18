import { describe, expect, it } from 'vitest';
import { SourceStatus } from '../../../competitors/enums/source-status.enum.js';
import { FetchFailureReason } from '../../../source/enums/fetch-failure-reason.enum.js';
import { FetchOutcome } from '../../../source/enums/fetch-outcome.enum.js';
import { PollOutcome } from '../../enums/poll-outcome.enum.js';
import { decidePoll } from '../../helpers/poll-decision.helper.js';
import { makeRawListing } from '../../../../../test/factories/listing.factory.js';

describe('decidePoll', () => {
  it('asks for a comparison when the listing is complete', () => {
    const decision = decidePoll({ outcome: FetchOutcome.Listed, body: makeRawListing() });

    expect(decision).toMatchObject({ outcome: null, sourceStatus: SourceStatus.Listed, retrySoon: false });
    expect(decision.toCompare?.listing.price).toBe('$39/mo');
  });

  it('records an incomplete poll and retries soon when a field is missing', () => {
    const decision = decidePoll({ outcome: FetchOutcome.Listed, body: makeRawListing({ tagline: null }) });

    expect(decision).toMatchObject({
      outcome: PollOutcome.Incomplete,
      toCompare: null,
      retrySoon: true,
      error: expect.stringContaining('tagline'),
    });
  });

  it('records not_listed and marks the competitor not listed on a 404', () => {
    expect(decidePoll({ outcome: FetchOutcome.NotListed })).toMatchObject({
      outcome: PollOutcome.NotListed,
      sourceStatus: SourceStatus.NotListed,
      retrySoon: false,
    });
  });

  it('records a failure with its reason and keeps the source status unknown', () => {
    const decision = decidePoll({
      outcome: FetchOutcome.Failed,
      reason: FetchFailureReason.ServerError,
      detail: 'HTTP 502: Bad Gateway',
      httpStatus: 502,
    });

    expect(decision).toMatchObject({
      outcome: PollOutcome.Failed,
      sourceStatus: null,
      retrySoon: true,
      error: 'server_error: HTTP 502: Bad Gateway',
    });
  });

  it('records a failure when the source stays rate limited', () => {
    expect(decidePoll({ outcome: FetchOutcome.RateLimited, retryAfterMs: 1_000 })).toMatchObject({
      outcome: PollOutcome.Failed,
      error: expect.stringContaining('rate_limited'),
    });
  });
});
