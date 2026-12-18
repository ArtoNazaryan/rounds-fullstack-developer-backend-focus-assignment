import type { ISnapshot } from './snapshot.interfaces';

export interface ITimelineEntry {
  snapshot: ISnapshot;
  // Older unchanged polls folded into this one, newest first.
  folded: ISnapshot[];
}
