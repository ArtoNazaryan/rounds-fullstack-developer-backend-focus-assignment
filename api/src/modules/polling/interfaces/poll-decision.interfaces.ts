import type { SourceStatus } from '../../competitors/enums/source-status.enum.js';
import type { INormalizedListing } from '../../source/interfaces/listing.interfaces.js';
import type { ListingVersion } from '../entities/listing-version.entity.js';
import type { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { INewPoll } from './poll.interfaces.js';

export interface IListingToCompare {
  listing: INormalizedListing;
  contentHash: string;
}

export interface IPollDecision {
  outcome: PollOutcome | null;
  toCompare: IListingToCompare | null;
  error: string | null;
  sourceStatus: SourceStatus | null;
  retrySoon: boolean;
}

export interface IVersionComparison {
  poll: INewPoll;
  previous: ListingVersion | null;
}
