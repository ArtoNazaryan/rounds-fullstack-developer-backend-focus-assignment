import type { PollOutcome } from '../enums/poll-outcome.enum.js';

export interface INewPoll {
  competitorId: string;
  polledAt: Date;
  outcome: PollOutcome;
  versionId: string | null;
  previousVersionId: string | null;
  error: string | null;
}

export interface ITimelinePage {
  limit: number;
  /** Only polls older than this poll id (keyset pagination). */
  beforeId: string | null;
}
