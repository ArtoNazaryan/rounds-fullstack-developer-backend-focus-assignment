import type { Logger } from '../../../config/logger.js';
import type { ListingVersionRepository } from '../repositories/listing-version.repository.js';
import type { PollRepository } from '../repositories/poll.repository.js';

const DELETE_BATCH_SIZE = 5_000;
const DAY_MS = 24 * 60 * 60 * 1_000;

export interface IRetentionResult {
  pollsDeleted: number;
  versionsDeleted: number;
}

/** Keeps poll history for the retention window (90 days by default) and nothing older. */
export class RetentionService {
  constructor(
    private readonly pollRepository: PollRepository,
    private readonly versionRepository: ListingVersionRepository,
    private readonly retentionDays: number,
    private readonly logger: Logger,
  ) {}

  async purge(now: Date = new Date()): Promise<IRetentionResult> {
    const cutoff = new Date(now.getTime() - this.retentionDays * DAY_MS);

    let pollsDeleted = 0;
    let batch: number;
    do {
      batch = await this.pollRepository.deleteBatchOlderThan(cutoff, DELETE_BATCH_SIZE);
      pollsDeleted += batch;
    } while (batch === DELETE_BATCH_SIZE);

    const versionsDeleted = await this.versionRepository.deleteUnreferenced();
    this.logger.info(
      { cutoff: cutoff.toISOString(), pollsDeleted, versionsDeleted },
      '[RetentionService] purged history past the retention window',
    );
    return { pollsDeleted, versionsDeleted };
  }
}
