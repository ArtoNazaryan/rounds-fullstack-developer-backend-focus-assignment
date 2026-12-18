import { describe, expect, it } from 'vitest';
import { PollOutcome } from '../../enums/poll-outcome.enum';
import { SummaryUnavailableReason } from '../../enums/summary-unavailable-reason.enum';
import { buildTimeline, noListingText, showsChangesInstead } from '../../helpers/timeline.helper';
import type { ISnapshot } from '../../interfaces/snapshot.interfaces';

let nextId = 0;

function makeSnapshot(outcome: PollOutcome, overrides: Partial<ISnapshot> = {}): ISnapshot {
  nextId += 1;
  return {
    id: String(nextId),
    fetchedAt: `2026-09-10T12:${String(60 - nextId).padStart(2, '0')}:00Z`,
    outcome,
    title: 'Acme CRM',
    tagline: 'Simple CRM',
    price: '$39/mo',
    description: 'Track leads.',
    changed: outcome === PollOutcome.Changed,
    changes: [],
    summary: null,
    summaryUnavailableReason: null,
    summaryError: null,
    error: null,
    ...overrides,
  };
}

describe('buildTimeline', () => {
  it('folds a run of unchanged polls into its newest entry', () => {
    const newest = makeSnapshot(PollOutcome.Unchanged);
    const middle = makeSnapshot(PollOutcome.Unchanged);
    const oldest = makeSnapshot(PollOutcome.Unchanged);

    const timeline = buildTimeline([newest, middle, oldest]);

    expect(timeline).toEqual([{ snapshot: newest, foldedCount: 2, oldestFetchedAt: oldest.fetchedAt }]);
  });

  it('keeps changed, failed and first polls as separate entries', () => {
    const snapshots = [
      makeSnapshot(PollOutcome.Unchanged),
      makeSnapshot(PollOutcome.Changed),
      makeSnapshot(PollOutcome.Unchanged),
      makeSnapshot(PollOutcome.Failed, { title: null }),
      makeSnapshot(PollOutcome.Unchanged),
      makeSnapshot(PollOutcome.First),
    ];

    expect(buildTimeline(snapshots).map((entry) => entry.snapshot.outcome)).toEqual([
      PollOutcome.Unchanged,
      PollOutcome.Changed,
      PollOutcome.Unchanged,
      PollOutcome.Failed,
      PollOutcome.Unchanged,
      PollOutcome.First,
    ]);
  });
});

describe('showsChangesInstead', () => {
  it.each([
    SummaryUnavailableReason.LlmFailed,
    SummaryUnavailableReason.LlmUnusable,
    SummaryUnavailableReason.DailyCapReached,
  ])('shows the field diff when the reason is %s', (reason) => {
    expect(showsChangesInstead(reason)).toBe(true);
  });

  it('does not while a summary is being generated', () => {
    expect(showsChangesInstead(SummaryUnavailableReason.Generating)).toBe(false);
  });
});

describe('noListingText', () => {
  it('explains a 404 as not listed', () => {
    expect(noListingText(makeSnapshot(PollOutcome.NotListed))).toMatch(/^Not listed at the source/);
  });

  it('names the missing fields of an incomplete listing', () => {
    const snapshot = makeSnapshot(PollOutcome.Incomplete, {
      title: null,
      error: 'source returned an incomplete listing (missing: price)',
    });

    expect(noListingText(snapshot)).toBe(
      'Source returned an incomplete listing (missing: price). Ignored, retrying soon.',
    );
  });

  it('includes the error of a failed poll', () => {
    expect(noListingText(makeSnapshot(PollOutcome.Failed, { error: 'timeout: no response' }))).toContain(
      'timeout: no response',
    );
  });
});
