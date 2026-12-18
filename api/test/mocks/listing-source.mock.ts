import { vi, type Mock } from 'vitest';
import { FetchFailureReason } from '../../src/modules/source/enums/fetch-failure-reason.enum.js';
import { FetchOutcome } from '../../src/modules/source/enums/fetch-outcome.enum.js';
import type { IListingSource } from '../../src/modules/source/interfaces/listing-source.interfaces.js';
import type { TSourceFetchResult } from '../../src/modules/source/types/source-fetch-result.types.js';

export interface IListingSourceMock extends IListingSource {
  fetchListing: Mock<IListingSource['fetchListing']>;
}

export function createListingSourceMock(): IListingSourceMock {
  return { fetchListing: vi.fn<IListingSource['fetchListing']>() };
}

export function listedResult(body: Record<string, unknown>): TSourceFetchResult {
  return { outcome: FetchOutcome.Listed, body };
}

export const NOT_LISTED_RESULT: TSourceFetchResult = { outcome: FetchOutcome.NotListed };

export const TIMEOUT_RESULT: TSourceFetchResult = {
  outcome: FetchOutcome.Failed,
  reason: FetchFailureReason.Timeout,
  detail: 'no complete response within 500ms',
  httpStatus: null,
};
