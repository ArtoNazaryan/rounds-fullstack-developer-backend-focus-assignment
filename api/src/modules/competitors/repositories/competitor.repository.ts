import { IsNull, type DataSource, type EntityManager } from 'typeorm';
import { Competitor } from '../entities/competitor.entity.js';
import type { SourceStatus } from '../enums/source-status.enum.js';

export class CompetitorRepository {
  constructor(private readonly dataSource: DataSource) {}

  findActive(): Promise<Competitor[]> {
    return this.dataSource.manager.find(Competitor, {
      where: { removedAt: IsNull() },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  isActive(id: string): Promise<boolean> {
    return this.dataSource.manager.existsBy(Competitor, { id, removedAt: IsNull() });
  }

  findForUpdate(manager: EntityManager, id: string): Promise<Competitor | null> {
    return manager.findOne(Competitor, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** New competitors are due at once, so the first poll runs right after the add. */
  async insert(manager: EntityManager, id: string, sourceStatus: SourceStatus): Promise<void> {
    await manager.insert(Competitor, { id, sourceStatus, nextPollAt: () => 'now()' });
  }

  async reactivate(manager: EntityManager, id: string, sourceStatus: SourceStatus): Promise<void> {
    await manager.update(Competitor, id, {
      removedAt: null,
      sourceStatus,
      nextPollAt: () => 'now()',
      pollLeaseUntil: null,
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
}
