import type { DataSource } from 'typeorm';
import { Competitor } from '../../src/modules/competitors/entities/competitor.entity.js';
import { SourceStatus } from '../../src/modules/competitors/enums/source-status.enum.js';

/** Inserts a tracked competitor directly, bypassing the source check. */
export async function seedCompetitor(
  dataSource: DataSource,
  id: string,
  overrides: Partial<Competitor> = {},
): Promise<Competitor> {
  return dataSource.manager.save(
    dataSource.manager.create(Competitor, {
      id,
      sourceStatus: SourceStatus.Listed,
      nextPollAt: new Date(),
      ...overrides,
    }),
  );
}

export function findCompetitor(dataSource: DataSource, id: string): Promise<Competitor> {
  return dataSource.manager.findOneByOrFail(Competitor, { id });
}
