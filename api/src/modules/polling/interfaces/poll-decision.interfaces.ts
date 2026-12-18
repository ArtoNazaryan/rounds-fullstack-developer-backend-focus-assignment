import type { SourceStatus } from '../../competitors/enums/source-status.enum.js';
import type { INormalizedListing } from '../../source/interfaces/listing.interfaces.js';
import type { ListingVersion } from '../entities/listing-version.entity.js';
import type { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { INewPoll } from './poll.interfaces.js';

/** A complete listing that still has to be compared with the stored version. */
export interface IListingToCompare {
  listing: INormalizedListing;
  contentHash: string;
}

/** What a fetch result means for the poll, before anything is compared or saved. */
export interface IPollDecision {
  /** Set for outcomes known without comparing (incomplete, not_listed, failed). */
  outcome: PollOutcome | null;
  toCompare: IListingToCompare | null;
  error: string | null;
  sourceStatus: SourceStatus | null;
  retrySoon: boolean;
}

export interface IVersionComparison {
  poll: INewPoll;
  /** The version this listing was compared against; null for the very first listing. */
  previous: ListingVersion | null;
}
