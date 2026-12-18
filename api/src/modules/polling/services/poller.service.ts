import type { DataSource, EntityManager } from 'typeorm';
import type { Logger } from '../../../config/logger.js';
import type { CompetitorScheduleService } from '../../competitors/services/competitor-schedule.service.js';
import { diffListings } from '../../source/helpers/listing.helper.js';
import type { IListingSource } from '../../source/interfaces/listing-source.interfaces.js';
import type { INormalizedListing } from '../../source/interfaces/listing.interfaces.js';
import type { SummaryService } from '../../summaries/services/summary.service.js';
import { EventType } from '../../events/enums/event-type.enum.js';
import type { EventPublisher } from '../../events/services/event-publisher.service.js';
import type { ListingVersion } from '../entities/listing-version.entity.js';
import { PollOutcome } from '../enums/poll-outcome.enum.js';
import { decidePoll } from '../helpers/poll-decision.helper.js';
import type {
  IListingToCompare,
  IPollDecision,
  IVersionComparison,
} from '../interfaces/poll-decision.interfaces.js';
import type { INewPoll } from '../interfaces/poll.interfaces.js';
import type { IPollerOptions } from '../interfaces/poller.interfaces.js';
import type { ListingVersionRepository } from '../repositories/listing-version.repository.js';
import type { PollRepository } from '../repositories/poll.repository.js';
import type { TPollResult } from '../types/poll-result.types.js';

export class PollerService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly listingSource: IListingSource,
    private readonly scheduleService: CompetitorScheduleService,
    private readonly pollRepository: PollRepository,
    private readonly versionRepository: ListingVersionRepository,
    private readonly summaryService: SummaryService,
    private readonly eventPublisher: EventPublisher,
    private readonly options: IPollerOptions,
    private readonly logger: Logger,
  ) {}

  /** Fetches one competitor and stores the poll, whatever its outcome. Never throws. */
  async poll(competitorId: string): Promise<TPollResult> {
    // Fetch outside the transaction: a slow source must never hold database locks.
    const decision = decidePoll(await this.listingSource.fetchListing(competitorId));
    const polledAt = new Date();

    try {
      const result = await this.dataSource.transaction((manager) =>
        this.save(manager, competitorId, decision, polledAt),
      );
      this.logger.info({ competitorId, result, error: decision.error }, '[PollerService] polled');
      if (result === PollOutcome.Changed) this.options.onChange?.();
      return result;
    } catch (error) {
      return this.handleSaveFailure(competitorId, error);
    }
  }

  private async save(
    manager: EntityManager,
    competitorId: string,
    decision: IPollDecision,
    polledAt: Date,
  ): Promise<TPollResult> {
    if (!(await this.scheduleService.lockActive(manager, competitorId))) return 'skipped';

    const comparison = decision.toCompare
      ? await this.compareAndStoreVersion(manager, competitorId, decision.toCompare, polledAt)
      : null;
    const poll: INewPoll = comparison?.poll ?? {
      competitorId,
      polledAt,
      outcome: decision.outcome ?? PollOutcome.Failed,
      versionId: null,
      previousVersionId: null,
      error: decision.error,
    };

    const saved = await this.pollRepository.insert(manager, poll);
    if (comparison?.previous && decision.toCompare && poll.outcome === PollOutcome.Changed) {
      await this.queueSummary(manager, saved.id, comparison.previous, decision.toCompare);
    }
    await this.scheduleService.recordPoll(manager, competitorId, {
      polledAt,
      nextPollAt: this.nextPollAt(polledAt, decision.retrySoon),
      ...(decision.sourceStatus ? { sourceStatus: decision.sourceStatus } : {}),
      changed: poll.outcome === PollOutcome.Changed,
    });
    await this.eventPublisher.publish(manager, { type: EventType.PollRecorded, competitorId });
    return poll.outcome;
  }

  /** "Changed" always means: differs from the last complete listing we stored for this competitor. */
  private async compareAndStoreVersion(
    manager: EntityManager,
    competitorId: string,
    { listing, contentHash }: IListingToCompare,
    polledAt: Date,
  ): Promise<IVersionComparison> {
    const latest = await this.versionRepository.findLatest(manager, competitorId);
    const base = { competitorId, polledAt, error: null };

    if (latest?.contentHash === contentHash) {
      const poll = { ...base, outcome: PollOutcome.Unchanged, versionId: latest.id, previousVersionId: null };
      return { poll, previous: latest };
    }
    const version = await this.versionRepository.insert(
      manager,
      competitorId,
      listing,
      contentHash,
      polledAt,
    );
    const poll = latest
      ? { ...base, outcome: PollOutcome.Changed, versionId: version.id, previousVersionId: latest.id }
      : { ...base, outcome: PollOutcome.First, versionId: version.id, previousVersionId: null };
    return { poll, previous: latest };
  }

  private queueSummary(
    manager: EntityManager,
    pollId: string,
    previous: ListingVersion,
    current: IListingToCompare,
  ): Promise<void> {
    return this.summaryService.enqueue(manager, {
      pollId,
      previousHash: previous.contentHash,
      currentHash: current.contentHash,
      request: {
        competitorId: previous.competitorId,
        title: current.listing.title,
        changes: diffListings(toListing(previous), current.listing),
      },
    });
  }

  private nextPollAt(from: Date, retrySoon: boolean): Date {
    const { intervalSeconds, retrySeconds, jitterRatio } = this.options;
    const baseSeconds = retrySoon ? Math.min(retrySeconds, intervalSeconds) : intervalSeconds;
    const jitter = (Math.random() * 2 - 1) * jitterRatio;
    return new Date(from.getTime() + baseSeconds * 1_000 * (1 + jitter));
  }

  /** The fetch happened but could not be saved (database trouble): the poll is retried, not lost silently. */
  private async handleSaveFailure(competitorId: string, error: unknown): Promise<TPollResult> {
    this.logger.error({ competitorId, error }, '[PollerService] could not save poll; will retry');
    try {
      await this.scheduleService.releaseLease(competitorId);
    } catch (releaseError) {
      // The lease expires on its own; the competitor is claimed again after that.
      this.logger.error({ competitorId, error: releaseError }, '[PollerService] could not release lease');
    }
    return PollOutcome.Failed;
  }
}

function toListing(version: ListingVersion): INormalizedListing {
  return {
    title: version.title,
    tagline: version.tagline,
    price: version.price,
    description: version.description,
  };
}
