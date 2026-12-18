export enum EventType {
  /** A poll was stored: the competitor's timeline and the list's recent-change flag may differ. */
  PollRecorded = 'poll.recorded',
  /** A summary reached a final state (ready, failed, unusable, cap reached). */
  SummaryUpdated = 'summary.updated',
}

/** Postgres NOTIFY channel shared by every instance. */
export const EVENTS_CHANNEL = 'competitorpulse_events';
