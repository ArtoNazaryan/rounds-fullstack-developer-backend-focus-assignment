import type { CompetitorService } from '../../competitors/services/competitor.service.js';
import { SummaryStatus } from '../../summaries/enums/summary-status.enum.js';
import type { ISummaryView } from '../../summaries/interfaces/summary-request.interfaces.js';
import type { SummaryService } from '../../summaries/services/summary.service.js';
import type { Poll } from '../entities/poll.entity.js';
import { PollOutcome } from '../enums/poll-outcome.enum.js';
import type { ITimelinePage } from '../interfaces/poll.interfaces.js';
import type { ISnapshotDto } from '../interfaces/snapshot-dto.interfaces.js';
import type { PollRepository } from '../repositories/poll.repository.js';

/** Reads a competitor's poll history for the timeline view. */
export class TimelineService {
  constructor(
    private readonly competitorService: CompetitorService,
    private readonly pollRepository: PollRepository,
    private readonly summaryService: SummaryService,
  ) {}

  async getSnapshots(competitorId: string, page: ITimelinePage): Promise<ISnapshotDto[]> {
    await this.competitorService.assertTracked(competitorId);
    const polls = await this.pollRepository.findTimeline(competitorId, page);
    const summaries = await this.summaryService.findForPolls(polls.map((poll) => poll.id));
    return polls.map((poll) => toSnapshotDto(poll, summaries.get(poll.id) ?? null));
  }
}

function toSnapshotDto(poll: Poll, summary: ISummaryView | null): ISnapshotDto {
  const version = poll.version ?? null;
  return {
    id: poll.id,
    fetchedAt: poll.polledAt.toISOString(),
    outcome: poll.outcome,
    title: version?.title ?? null,
    tagline: version?.tagline ?? null,
    price: version?.price ?? null,
    description: version?.description ?? null,
    changed: poll.outcome === PollOutcome.Changed,
    summary: summary?.status === SummaryStatus.Ready ? summary.text : null,
    summaryStatus: summary?.status ?? null,
    error: poll.error,
  };
}
