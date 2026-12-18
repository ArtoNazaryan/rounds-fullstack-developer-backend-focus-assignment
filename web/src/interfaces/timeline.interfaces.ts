import type { ISnapshot } from './snapshot.interfaces';

/** One card on the timeline: a poll, plus how many identical "no change" polls it stands for. */
export interface ITimelineEntry {
  snapshot: ISnapshot;
  /** Further consecutive unchanged polls folded into this card (0 = just this poll). */
  foldedCount: number;
  /** fetchedAt of the oldest folded poll, when foldedCount > 0. */
  oldestFetchedAt: string | null;
}
