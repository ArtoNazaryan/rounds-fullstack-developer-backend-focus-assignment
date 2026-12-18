import { WorkerPool } from '../../../common/jobs/worker-pool.js';
import type { Logger } from '../../../config/logger.js';
import type { CompetitorScheduleService } from '../../competitors/services/competitor-schedule.service.js';
import type { PollerService } from '../services/poller.service.js';

export interface IPollJobOptions {
  tickMs: number;
  concurrency: number;
}

/** Polls every competitor that is due. The source's rate limiter, not this concurrency, sets the pace. */
export function createPollJob(
  scheduleService: CompetitorScheduleService,
  poller: PollerService,
  options: IPollJobOptions,
  logger: Logger,
): WorkerPool<string> {
  return new WorkerPool<string>({
    name: 'poll',
    tickMs: options.tickMs,
    concurrency: options.concurrency,
    claim: (limit) => scheduleService.claimDue(limit),
    process: (competitorId) => poller.poll(competitorId),
    logger,
  });
}
