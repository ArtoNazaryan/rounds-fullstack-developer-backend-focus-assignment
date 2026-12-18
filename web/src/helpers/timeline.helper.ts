import { PollOutcome } from '../enums/poll-outcome.enum';
import { SummaryUnavailableReason } from '../enums/summary-unavailable-reason.enum';
import type { IFieldChange, ISnapshot } from '../interfaces/snapshot.interfaces';
import type { ITimelineEntry } from '../interfaces/timeline.interfaces';

/** Folds runs of consecutive unchanged polls (newest first) into one entry; every other poll keeps its card. */
export function buildTimeline(snapshots: readonly ISnapshot[]): ITimelineEntry[] {
  const entries: ITimelineEntry[] = [];
  for (const snapshot of snapshots) {
    const previous = entries.at(-1);
    const continuesRun =
      previous?.snapshot.outcome === PollOutcome.Unchanged && snapshot.outcome === PollOutcome.Unchanged;
    if (previous && continuesRun) {
      previous.foldedCount += 1;
      previous.oldestFetchedAt = snapshot.fetchedAt;
    } else {
      entries.push({ snapshot, foldedCount: 0, oldestFetchedAt: null });
    }
  }
  return entries;
}

const REASON_TEXT: Readonly<Record<SummaryUnavailableReason, string>> = {
  [SummaryUnavailableReason.FirstSnapshot]: 'First snapshot: nothing to compare with yet.',
  [SummaryUnavailableReason.NoChange]: 'No change since previous snapshot.',
  [SummaryUnavailableReason.NoListing]: 'No listing in this poll, so nothing to summarise.',
  [SummaryUnavailableReason.Generating]: 'Generating AI summary…',
  [SummaryUnavailableReason.LlmFailed]: 'No AI summary: the LLM failed after several tries.',
  [SummaryUnavailableReason.LlmUnusable]: 'No AI summary: the LLM answer could not be used.',
  [SummaryUnavailableReason.DailyCapReached]: 'No AI summary: the daily LLM call limit was reached.',
};

export function summaryReasonText(reason: SummaryUnavailableReason): string {
  return REASON_TEXT[reason];
}

/** Reasons where the plain field-by-field diff stands in for the missing summary. */
export function showsChangesInstead(reason: SummaryUnavailableReason | null): boolean {
  return (
    reason === SummaryUnavailableReason.LlmFailed ||
    reason === SummaryUnavailableReason.LlmUnusable ||
    reason === SummaryUnavailableReason.DailyCapReached
  );
}

const FIELD_LABELS: Readonly<Record<IFieldChange['field'], string>> = {
  title: 'Title',
  tagline: 'Tagline',
  price: 'Price',
  description: 'Description',
};

export function fieldLabel(field: IFieldChange['field']): string {
  return FIELD_LABELS[field];
}

/** Headline for polls that brought back no listing. */
export function noListingText(snapshot: ISnapshot): string {
  switch (snapshot.outcome) {
    case PollOutcome.NotListed:
      return 'Not listed at the source (404): delisted, or the id is unknown.';
    case PollOutcome.Incomplete:
      return `${capitalize(snapshot.error ?? 'source returned an incomplete listing')}. Ignored, retrying soon.`;
    default:
      return `Poll failed: ${snapshot.error ?? 'unknown error'}. It will be retried shortly.`;
  }
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString();
}
