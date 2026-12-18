import type { DataSource, EntityManager } from 'typeorm';
import { Poll } from '../entities/poll.entity.js';
import type { INewPoll, ITimelinePage } from '../interfaces/poll.interfaces.js';

export class PollRepository {
  constructor(private readonly dataSource: DataSource) {}

  insert(manager: EntityManager, poll: INewPoll): Promise<Poll> {
    return manager.save(manager.create(Poll, poll));
  }

  findTimeline(competitorId: string, page: ITimelinePage): Promise<Poll[]> {
    const query = this.dataSource.manager
      .createQueryBuilder(Poll, 'poll')
      .leftJoinAndSelect('poll.version', 'version')
      .leftJoinAndSelect('poll.previousVersion', 'previousVersion')
      .where('poll.competitorId = :competitorId', { competitorId })
      .orderBy('poll.polledAt', 'DESC')
      .addOrderBy('poll.id', 'DESC')
      .limit(page.limit);

    if (page.beforeId) {
      query.andWhere(
        '(poll.polledAt, poll.id) < (SELECT p.polled_at, p.id FROM polls p WHERE p.id = :beforeId)',
        { beforeId: page.beforeId },
      );
    }
    return query.getMany();
  }

  async deleteBatchOlderThan(cutoff: Date, batchSize: number): Promise<number> {
    const [, deleted]: [unknown[], number] = await this.dataSource.query(
      `DELETE FROM polls WHERE id IN (SELECT id FROM polls WHERE polled_at < $1 LIMIT $2)`,
      [cutoff, batchSize],
    );
    return deleted;
  }
}
