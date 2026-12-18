import type { DataSource, EntityManager } from 'typeorm';
import { retryDelayMs } from '../../../common/helpers/backoff.helper.js';
import type { Logger } from '../../../config/logger.js';
import type { Summary } from '../entities/summary.entity.js';
import { SummaryStatus } from '../enums/summary-status.enum.js';
import { LlmPermanentError, LlmUnusableResponseError } from '../errors/llm.errors.js';
import type {
  ILlmUsageDto,
  INewSummary,
  ISummarizer,
  ISummaryJob,
  ISummaryOptions,
  ISummaryView,
} from '../interfaces/summary-request.interfaces.js';
import type { LlmUsageRepository } from '../repositories/llm-usage.repository.js';
import type { SummaryCacheRepository } from '../repositories/summary-cache.repository.js';
import type { SummaryRepository } from '../repositories/summary.repository.js';
import { EventType } from '../../events/enums/event-type.enum.js';
import type { EventPublisher } from '../../events/services/event-publisher.service.js';

const MAX_RETRY_DELAY_MS = 5 * 60_000;

export class SummaryService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly summaryRepository: SummaryRepository,
    private readonly cacheRepository: SummaryCacheRepository,
    private readonly usageRepository: LlmUsageRepository,
    private readonly summarizer: ISummarizer,
    private readonly eventPublisher: EventPublisher,
    private readonly options: ISummaryOptions,
    private readonly logger: Logger,
  ) {}

  /** Queues a summary inside the poll's own transaction: the change and its pending summary commit together. */
  enqueue(manager: EntityManager, summary: INewSummary): Promise<void> {
    return this.summaryRepository.insertPending(manager, summary);
  }

  claimDue(limit: number, leaseSeconds: number): Promise<ISummaryJob[]> {
    return this.summaryRepository.claimDue(limit, leaseSeconds);
  }

  async findForPolls(pollIds: readonly string[]): Promise<Map<string, ISummaryView>> {
    const summaries = await this.summaryRepository.findByPollIds(pollIds);
    return new Map(
      summaries.map((summary) => [
        summary.pollId,
        { status: summary.status, text: summary.text, error: summary.error },
      ]),
    );
  }

  async usageToday(): Promise<ILlmUsageDto> {
    return { ...(await this.usageRepository.today()), cap: this.options.dailyCap };
  }

  /** One attempt at one summary. Never throws: every outcome ends in a stored state or a scheduled retry. */
  async process(job: ISummaryJob): Promise<void> {
    const summary = await this.summaryRepository.findPending(job.pollId);
    if (!summary) return;

    const cached = await this.cacheRepository.find(
      summary.previousHash,
      summary.currentHash,
      this.summarizer.model,
    );
    if (cached) {
      await this.dataSource.transaction(async (manager) => {
        if (await this.summaryRepository.markReady(manager, summary.pollId, cached)) {
          await this.notify(manager, summary);
        }
      });
      this.logger.info({ pollId: summary.pollId }, '[SummaryService] summary served from cache, no LLM call');
      return;
    }

    // Every call counts, retries included; cache hits above are free.
    if (!(await this.usageRepository.tryReserve(this.options.dailyCap))) {
      await this.markFinal(
        summary,
        SummaryStatus.CapReached,
        `daily cap of ${this.options.dailyCap} LLM calls reached`,
      );
      this.logger.warn({ pollId: summary.pollId }, '[SummaryService] daily LLM cap reached; summary skipped');
      return;
    }

    try {
      const text = await this.summarizer.summarize(summary.request);
      await this.saveReady(summary, text);
      this.logger.info({ pollId: summary.pollId, attempt: job.attempt }, '[SummaryService] summary ready');
    } catch (error) {
      await this.handleFailure(summary, job.attempt, error);
    }
  }

  private async saveReady(summary: Summary, text: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (await this.summaryRepository.markReady(manager, summary.pollId, text)) {
        await this.notify(manager, summary);
      }
      await this.cacheRepository.save(
        manager,
        summary.previousHash,
        summary.currentHash,
        this.summarizer.model,
        text,
      );
    });
  }

  private async handleFailure(summary: Summary, attempt: number, error: unknown): Promise<void> {
    const message = error instanceof Error ? error.message : String(error);
    const context = { pollId: summary.pollId, attempt, error: message };

    if (error instanceof LlmUnusableResponseError) {
      this.logger.warn(context, '[SummaryService] unusable LLM answer');
      await this.markFinal(summary, SummaryStatus.Unusable, message);
      return;
    }
    if (error instanceof LlmPermanentError || attempt >= this.options.maxAttempts) {
      this.logger.error(context, '[SummaryService] summary failed for good');
      await this.markFinal(summary, SummaryStatus.Failed, message);
      return;
    }

    const delayMs = retryDelayMs(attempt, this.options.retryBaseMs, MAX_RETRY_DELAY_MS);
    this.logger.warn({ ...context, retryInMs: delayMs }, '[SummaryService] summary failed; will retry');
    await this.summaryRepository.scheduleRetry(summary.pollId, new Date(Date.now() + delayMs), message);
  }

  private async markFinal(
    summary: Summary,
    status: SummaryStatus.Failed | SummaryStatus.Unusable | SummaryStatus.CapReached,
    error: string,
  ): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      if (await this.summaryRepository.markFinal(manager, summary.pollId, status, error)) {
        await this.notify(manager, summary);
      }
    });
  }

  private notify(manager: EntityManager, summary: Summary): Promise<void> {
    return this.eventPublisher.publish(manager, {
      type: EventType.SummaryUpdated,
      competitorId: summary.competitorId,
    });
  }
}
