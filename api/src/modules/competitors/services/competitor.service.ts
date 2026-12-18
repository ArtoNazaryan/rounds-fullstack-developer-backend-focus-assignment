import type { DataSource } from 'typeorm';
import { isUniqueViolation } from '../../../common/helpers/postgres-error.helper.js';
import type { Logger } from '../../../config/logger.js';
import { FetchOutcome } from '../../source/enums/fetch-outcome.enum.js';
import { RequestPriority } from '../../source/enums/request-priority.enum.js';
import type { IListingSource } from '../../source/interfaces/listing-source.interfaces.js';
import type { Competitor } from '../entities/competitor.entity.js';
import { SourceStatus } from '../enums/source-status.enum.js';
import { alreadyTrackedError, notTrackedError, unknownAtSourceError } from '../errors/competitor.errors.js';
import type { ICompetitorDto } from '../interfaces/competitor-dto.interfaces.js';
import type { CompetitorRepository } from '../repositories/competitor.repository.js';

export class CompetitorService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly competitorRepository: CompetitorRepository,
    private readonly listingSource: IListingSource,
    private readonly logger: Logger,
  ) {}

  async list(now: Date = new Date()): Promise<ICompetitorDto[]> {
    const competitors = await this.competitorRepository.findActive();
    return competitors.map((competitor) => toCompetitorDto(competitor, now));
  }

  /**
   * The source can't tell "unknown id" from "delisted for now", and sometimes can't answer at all.
   * A 404 rejects the id (most likely a typo); no answer adds it as unverified and the first poll decides.
   */
  async add(id: string): Promise<ICompetitorDto> {
    if (await this.competitorRepository.isActive(id)) throw alreadyTrackedError(id);

    const sourceStatus = await this.checkSource(id);
    try {
      await this.dataSource.transaction(async (manager) => {
        const existing = await this.competitorRepository.findForUpdate(manager, id);
        if (existing && !existing.removedAt) throw alreadyTrackedError(id);
        if (existing) await this.competitorRepository.reactivate(manager, id, sourceStatus);
        else await this.competitorRepository.insert(manager, id, sourceStatus);
      });
    } catch (error) {
      // Two requests adding the same new id at once: the second hits the primary key.
      if (isUniqueViolation(error)) throw alreadyTrackedError(id);
      throw error;
    }

    this.logger.info({ competitorId: id, sourceStatus }, '[CompetitorService] competitor tracked');
    const competitor = await this.competitorRepository.findById(id);
    if (!competitor) throw notTrackedError(id);
    return toCompetitorDto(competitor, new Date());
  }

  async remove(id: string): Promise<void> {
    if (!(await this.competitorRepository.softDelete(id))) throw notTrackedError(id);
    this.logger.info({ competitorId: id }, '[CompetitorService] competitor removed');
  }

  async assertTracked(id: string): Promise<void> {
    if (!(await this.competitorRepository.isActive(id))) throw notTrackedError(id);
  }

  private async checkSource(id: string): Promise<SourceStatus> {
    const result = await this.listingSource.fetchListing(id, RequestPriority.High);
    switch (result.outcome) {
      case FetchOutcome.Listed:
        return SourceStatus.Listed;
      case FetchOutcome.NotListed:
        throw unknownAtSourceError(id);
      case FetchOutcome.RateLimited:
      case FetchOutcome.Failed:
        this.logger.warn({ competitorId: id, result }, '[CompetitorService] source check inconclusive');
        return SourceStatus.Unverified;
    }
  }
}

const RECENT_CHANGE_WINDOW_MS = 24 * 60 * 60 * 1_000;

function toCompetitorDto(competitor: Competitor, now: Date): ICompetitorDto {
  const lastChangedAt = competitor.lastChangedAt;
  return {
    id: competitor.id,
    sourceStatus: competitor.sourceStatus,
    everListed: competitor.firstListedAt !== null,
    lastPolledAt: competitor.lastPolledAt?.toISOString() ?? null,
    lastChangedAt: lastChangedAt?.toISOString() ?? null,
    changedInLast24h:
      lastChangedAt !== null && now.getTime() - lastChangedAt.getTime() <= RECENT_CHANGE_WINDOW_MS,
  };
}
