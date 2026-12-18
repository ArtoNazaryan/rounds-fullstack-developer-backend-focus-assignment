import type { SourceStatus } from '../enums/source-status.enum.js';

export interface IPollBookkeeping {
  polledAt: Date;
  nextPollAt: Date;
  sourceStatus?: SourceStatus;
  changed: boolean;
}
