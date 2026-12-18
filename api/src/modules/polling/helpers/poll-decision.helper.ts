import { SourceStatus } from '../../competitors/enums/source-status.enum.js';
import { FetchOutcome } from '../../source/enums/fetch-outcome.enum.js';
import { normalizeListing } from '../../source/helpers/listing.helper.js';
import type { TSourceFetchResult } from '../../source/types/source-fetch-result.types.js';
import { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { IPollDecision } from '../interfaces/poll-decision.interfaces.js';

/** Turns a raw fetch result into a poll decision. Pure, so every branch is unit-tested. */
export function decidePoll(result: TSourceFetchResult): IPollDecision {
  switch (result.outcome) {
    case FetchOutcome.Listed: {
      const normalized = normalizeListing(result.body);
      if (!normalized.complete) {
        return {
          outcome: PollOutcome.Incomplete,
          toCompare: null,
          error: `source returned an incomplete listing (missing: ${normalized.missingFields.join(', ')})`,
          sourceStatus: SourceStatus.Listed,
          retrySoon: true,
        };
      }
      return {
        outcome: null,
        toCompare: { listing: normalized.listing, contentHash: normalized.contentHash },
        error: null,
        sourceStatus: SourceStatus.Listed,
        retrySoon: false,
      };
    }
    case FetchOutcome.NotListed:
      return {
        outcome: PollOutcome.NotListed,
        toCompare: null,
        error: null,
        sourceStatus: SourceStatus.NotListed,
        retrySoon: false,
      };
    case FetchOutcome.RateLimited:
      return {
        outcome: PollOutcome.Failed,
        toCompare: null,
        error: 'rate_limited: source kept answering 429 after retries',
        sourceStatus: null,
        retrySoon: true,
      };
    case FetchOutcome.Failed:
      return {
        outcome: PollOutcome.Failed,
        toCompare: null,
        error: `${result.reason}: ${result.detail}`,
        sourceStatus: null,
        retrySoon: true,
      };
  }
}
