import type { SourceStatus } from '../enums/source-status.enum.js';

/** What the poller reports back about one competitor after a poll. */
export interface IPollBookkeeping {
  polledAt: Date;
  nextPollAt: Date;
  /** Left out when the poll learned nothing about the source status (e.g. a timeout). */
  sourceStatus?: SourceStatus;
  changed: boolean;
}
