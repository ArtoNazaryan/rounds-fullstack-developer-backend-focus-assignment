import { WorkerPool } from '../../../common/jobs/worker-pool.js';
import type { Logger } from '../../../config/logger.js';
import type { ISummaryJob } from '../interfaces/summary-request.interfaces.js';
import type { SummaryService } from '../services/summary.service.js';

export interface ISummaryJobOptions {
  tickMs: number;
  concurrency: number;
  llmTimeoutMs: number;
}

/** Margin on top of the LLM timeout, so a lease never expires while its call can still answer. */
const LEASE_MARGIN_SECONDS = 30;

export function createSummaryJob(
  summaryService: SummaryService,
  options: ISummaryJobOptions,
  logger: Logger,
): WorkerPool<ISummaryJob> {
  const leaseSeconds = Math.ceil(options.llmTimeoutMs / 1_000) + LEASE_MARGIN_SECONDS;
  return new WorkerPool<ISummaryJob>({
    name: 'summary',
    tickMs: options.tickMs,
    concurrency: options.concurrency,
    claim: (limit) => summaryService.claimDue(limit, leaseSeconds),
    process: (job) => summaryService.process(job),
    logger,
  });
}
