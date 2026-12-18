import type { EntityManager } from 'typeorm';
import type { INormalizedListing } from '../../source/interfaces/listing.interfaces.js';
import { ListingVersion } from '../entities/listing-version.entity.js';

export class ListingVersionRepository {
  findLatest(manager: EntityManager, competitorId: string): Promise<ListingVersion | null> {
    return manager.findOne(ListingVersion, { where: { competitorId }, order: { id: 'DESC' } });
  }

  insert(
    manager: EntityManager,
    competitorId: string,
    listing: INormalizedListing,
    contentHash: string,
    firstSeenAt: Date,
  ): Promise<ListingVersion> {
    return manager.save(
      manager.create(ListingVersion, { competitorId, contentHash, firstSeenAt, ...listing }),
    );
  }
}
