import type { EntityManager } from 'typeorm';
import type { Competitor } from '../entities/competitor.entity.js';
import type { IPollBookkeeping } from '../interfaces/competitor-schedule.interfaces.js';
import type { CompetitorRepository } from '../repositories/competitor.repository.js';

/** The scheduling side of competitors: which are due, and what happened when they were polled. */
export class CompetitorScheduleService {
  constructor(
    private readonly competitorRepository: CompetitorRepository,
    private readonly leaseSeconds: number,
  ) {}

  claimDue(limit: number): Promise<string[]> {
    return this.competitorRepository.claimDue(limit, this.leaseSeconds);
  }

  /** Locks the row for the poll's transaction; null when it was removed meanwhile. */
  async lockActive(manager: EntityManager, id: string): Promise<Competitor | null> {
    const competitor = await this.competitorRepository.findForUpdate(manager, id);
    return competitor && !competitor.removedAt ? competitor : null;
  }

  recordPoll(manager: EntityManager, id: string, bookkeeping: IPollBookkeeping): Promise<void> {
    return this.competitorRepository.recordPoll(manager, id, bookkeeping);
  }

  releaseLease(id: string): Promise<void> {
    return this.competitorRepository.releaseLease(id);
  }
}
