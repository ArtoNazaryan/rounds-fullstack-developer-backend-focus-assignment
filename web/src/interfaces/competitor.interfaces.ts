import type { SourceStatus } from '../enums/source-status.enum';

export interface ICompetitor {
  id: string;
  sourceStatus: SourceStatus;
  everListed: boolean;
  lastPolledAt: string | null;
  lastChangedAt: string | null;
  changedInLast24h: boolean;
}
