import { In, IsNull, type DataSource, type EntityManager } from 'typeorm';
import { SourceStatus as Status } from '../enums/source-status.enum.js';
import { Competitor } from '../entities/competitor.entity.js';
import type { IPollBookkeeping } from '../interfaces/competitor-schedule.interfaces.js';

export class CompetitorRepository {
  constructor(private readonly dataSource: DataSource) {}

  findActive(): Promise<Competitor[]> {
    return this.dataSource.manager.find(Competitor, {
      where: { removedAt: IsNull() },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  findById(id: string): Promise<Competitor | null> {
    return this.dataSource.manager.findOneBy(Competitor, { id });
  }

  isActive(id: string): Promise<boolean> {
    return this.dataSource.manager.existsBy(Competitor, { id, removedAt: IsNull() });
  }

  findForUpdate(manager: EntityManager, id: string): Promise<Competitor | null> {
    return manager.findOne(Competitor, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** New competitors are due at once, so the first poll runs right after the add. */
  async insert(manager: EntityManager, id: string, sourceStatus: Status): Promise<void> {
    await manager.insert(Competitor, {
      id,
      sourceStatus,
      nextPollAt: () => 'now()',
      ...(sourceStatus === Status.Listed ? { firstListedAt: () => 'now()' } : {}),
    });
  }

  async reactivate(manager: EntityManager, id: string, sourceStatus: Status): Promise<void> {
    await manager.update(Competitor, id, {
      removedAt: null,
      sourceStatus,
      nextPollAt: () => 'now()',
      pollLeaseUntil: null,
      ...(sourceStatus === Status.Listed ? { firstListedAt: () => 'COALESCE(first_listed_at, now())' } : {}),
    });
  }

  async softDelete(id: string): Promise<boolean> {
    const result = await this.dataSource.manager.update(
      Competitor,
      { id, removedAt: IsNull() },
      { removedAt: () => 'now()', pollLeaseUntil: null },
    );
    return (result.affected ?? 0) > 0;
  }

  /**
   * Claims due competitors for one poller: `SKIP LOCKED` keeps two pollers off the same rows, and the
   * lease keeps a slow poll from being claimed again before it finishes.
   */
  claimDue(limit: number, leaseSeconds: number): Promise<string[]> {
    return this.dataSource.transaction(async (manager) => {
      const due = await manager
        .createQueryBuilder(Competitor, 'competitor')
        .select('competitor.id')
        .where('competitor.removedAt IS NULL')
        .andWhere('competitor.nextPollAt <= now()')
        .andWhere('(competitor.pollLeaseUntil IS NULL OR competitor.pollLeaseUntil < now())')
        .orderBy('competitor.nextPollAt', 'ASC')
        .limit(limit)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .getMany();
      if (due.length === 0) return [];

      const ids = due.map((competitor) => competitor.id);
      await manager.update(
        Competitor,
        { id: In(ids) },
        { pollLeaseUntil: () => `now() + make_interval(secs => ${Number(leaseSeconds)})` },
      );
      return ids;
    });
  }

  async recordPoll(manager: EntityManager, id: string, bookkeeping: IPollBookkeeping): Promise<void> {
    await manager.update(Competitor, id, {
      lastPolledAt: bookkeeping.polledAt,
      nextPollAt: bookkeeping.nextPollAt,
      pollLeaseUntil: null,
      ...(bookkeeping.sourceStatus ? { sourceStatus: bookkeeping.sourceStatus } : {}),
      ...(bookkeeping.sourceStatus === Status.Listed
        ? { firstListedAt: () => 'COALESCE(first_listed_at, now())' }
        : {}),
      ...(bookkeeping.changed ? { lastChangedAt: bookkeeping.polledAt } : {}),
    });
  }

  /** Frees the lease without touching the schedule; used when a poll could not be saved. */
  async releaseLease(id: string): Promise<void> {
    await this.dataSource.manager.update(Competitor, id, { pollLeaseUntil: null });
  }
}
