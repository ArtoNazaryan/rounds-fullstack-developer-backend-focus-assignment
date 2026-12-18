import type { DataSource, EntityManager } from 'typeorm';
import type { INormalizedListing } from '../../source/interfaces/listing.interfaces.js';
import { ListingVersion } from '../entities/listing-version.entity.js';

export class ListingVersionRepository {
  constructor(private readonly dataSource: DataSource) {}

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

  /** Versions no remaining poll points at, except each competitor's latest: the next poll compares against it. */
  async deleteUnreferenced(): Promise<number> {
    const [, deleted]: [unknown[], number] = await this.dataSource.query(`
      DELETE FROM listing_versions v
       WHERE NOT EXISTS (SELECT 1 FROM polls p WHERE p.version_id = v.id OR p.previous_version_id = v.id)
         AND v.id <> (SELECT max(latest.id) FROM listing_versions latest WHERE latest.competitor_id = v.competitor_id)`);
    return deleted;
  }
}
