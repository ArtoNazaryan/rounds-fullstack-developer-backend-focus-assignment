import { In, type DataSource, type EntityManager } from 'typeorm';
import { Summary } from '../entities/summary.entity.js';
import { SummaryStatus } from '../enums/summary-status.enum.js';
import type {
  IClaimedSummaryRow,
  INewSummary,
  ISummaryJob,
} from '../interfaces/summary-request.interfaces.js';

const ERROR_MAX_CHARS = 500;

export class SummaryRepository {
  constructor(private readonly dataSource: DataSource) {}

  async insertPending(manager: EntityManager, summary: INewSummary): Promise<void> {
    await manager.insert(Summary, {
      ...summary,
      competitorId: summary.request.competitorId,
      status: SummaryStatus.Pending,
      nextAttemptAt: () => 'now()',
    });
  }

  /** Same pattern as the poll queue: SKIP LOCKED plus a lease that outlives one LLM call. */
  async claimDue(limit: number, leaseSeconds: number): Promise<ISummaryJob[]> {
    // For UPDATE ... RETURNING, TypeORM's postgres driver answers [rows, affectedCount].
    const [rows]: [IClaimedSummaryRow[], number] = await this.dataSource.query(
      `UPDATE summaries
          SET lease_until = now() + make_interval(secs => $2), attempts = attempts + 1, updated_at = now()
        WHERE poll_id IN (
          SELECT poll_id FROM summaries
           WHERE status = 'pending'
             AND next_attempt_at <= now()
             AND (lease_until IS NULL OR lease_until < now())
           ORDER BY next_attempt_at
           LIMIT $1
           FOR UPDATE SKIP LOCKED)
      RETURNING poll_id, attempts`,
      [limit, leaseSeconds],
    );
    return rows.map((row) => ({ pollId: row.poll_id, attempt: row.attempts }));
  }

  findPending(pollId: string): Promise<Summary | null> {
    return this.dataSource.manager.findOneBy(Summary, { pollId, status: SummaryStatus.Pending });
  }

  findByPollIds(pollIds: readonly string[]): Promise<Summary[]> {
    if (pollIds.length === 0) return Promise.resolve([]);
    return this.dataSource.manager.findBy(Summary, { pollId: In([...pollIds]) });
  }

  /** Only a pending row moves on: a late duplicate result can't overwrite a final state. */
  async markReady(manager: EntityManager, pollId: string, text: string): Promise<boolean> {
    return this.finish(manager, pollId, { status: SummaryStatus.Ready, text, error: null });
  }

  async markFinal(
    manager: EntityManager,
    pollId: string,
    status: Exclude<SummaryStatus, SummaryStatus.Pending | SummaryStatus.Ready>,
    error: string,
  ): Promise<boolean> {
    return this.finish(this.dataSource.manager, pollId, {
      status,
      text: null,
      error: error.slice(0, ERROR_MAX_CHARS),
    });
  }

  async scheduleRetry(pollId: string, retryAt: Date, error: string): Promise<void> {
    await this.dataSource.manager.update(
      Summary,
      { pollId, status: SummaryStatus.Pending },
      {
        nextAttemptAt: retryAt,
        leaseUntil: null,
        error: error.slice(0, ERROR_MAX_CHARS),
        updatedAt: () => 'now()',
      },
    );
  }

  private async finish(
    manager: EntityManager,
    pollId: string,
    changes: Pick<Summary, 'status' | 'text' | 'error'>,
  ): Promise<boolean> {
    const result = await manager.update(
      Summary,
      { pollId, status: SummaryStatus.Pending },
      { ...changes, nextAttemptAt: null, leaseUntil: null, updatedAt: () => 'now()' },
    );
    return (result.affected ?? 0) > 0;
  }
}
