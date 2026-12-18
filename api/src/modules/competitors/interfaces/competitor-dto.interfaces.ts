import type { SourceStatus } from '../enums/source-status.enum.js';

export interface ICompetitorDto {
  id: string;
  sourceStatus: SourceStatus;
}
