import type { SourceStatus } from '../enums/source-status.enum.js';

export interface ICompetitorDto {
  id: string;
  sourceStatus: SourceStatus;
  everListed: boolean;
  lastPolledAt: string | null;
  lastChangedAt: string | null;
  changedInLast24h: boolean;
}
