import type { DataSource, EntityManager } from 'typeorm';
import { SummaryCacheEntry } from '../entities/summary-cache.entity.js';

export class SummaryCacheRepository {
  constructor(private readonly dataSource: DataSource) {}

  async find(previousHash: string, currentHash: string, model: string): Promise<string | null> {
    const entry = await this.dataSource.manager.findOneBy(SummaryCacheEntry, {
      previousHash,
      currentHash,
      model,
    });
    return entry?.text ?? null;
  }

  async save(
    manager: EntityManager,
    previousHash: string,
    currentHash: string,
    model: string,
    text: string,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(SummaryCacheEntry)
      .values({ previousHash, currentHash, model, text })
      .orIgnore()
      .execute();
  }
}
