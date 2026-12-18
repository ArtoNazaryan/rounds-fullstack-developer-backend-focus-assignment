import type { ISnapshot } from './snapshot.interfaces';

export interface ITimelineEntry {
  snapshot: ISnapshot;
  foldedCount: number;
  oldestFetchedAt: string | null;
}
