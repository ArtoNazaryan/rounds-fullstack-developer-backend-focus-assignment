import type { SourceStatus } from '../enums/source-status.enum.js';

export interface ICompetitorDto {
  id: string;
  sourceStatus: SourceStatus;
  /** False while the source has never returned a listing for this id (unverified, or never found). */
  everListed: boolean;
  lastPolledAt: string | null;
  lastChangedAt: string | null;
  /** A poll found a change that matters within the last 24 hours. */
  changedInLast24h: boolean;
}
