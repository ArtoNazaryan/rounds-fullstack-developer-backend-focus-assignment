import { describe, expect, it } from 'vitest';
import { SummaryStatus } from '../../../summaries/enums/summary-status.enum.js';
import { PollOutcome } from '../../enums/poll-outcome.enum.js';
import { SummaryUnavailableReason } from '../../enums/summary-unavailable-reason.enum.js';
import { summaryUnavailableReason } from '../../helpers/summary-reason.helper.js';

describe('summaryUnavailableReason', () => {
  it.each([
    [PollOutcome.First, SummaryUnavailableReason.FirstSnapshot],
    [PollOutcome.Unchanged, SummaryUnavailableReason.NoChange],
    [PollOutcome.Incomplete, SummaryUnavailableReason.NoListing],
    [PollOutcome.NotListed, SummaryUnavailableReason.NoListing],
    [PollOutcome.Failed, SummaryUnavailableReason.NoListing],
  ])('explains a %s poll as %s', (outcome, reason) => {
    expect(summaryUnavailableReason(outcome, null)).toBe(reason);
  });

  it.each([
    [SummaryStatus.Pending, SummaryUnavailableReason.Generating],
    [SummaryStatus.Failed, SummaryUnavailableReason.LlmFailed],
    [SummaryStatus.Unusable, SummaryUnavailableReason.LlmUnusable],
    [SummaryStatus.CapReached, SummaryUnavailableReason.DailyCapReached],
  ])('explains a change whose summary is %s as %s', (status, reason) => {
    expect(summaryUnavailableReason(PollOutcome.Changed, status)).toBe(reason);
  });

  it('returns null when the summary is ready', () => {
    expect(summaryUnavailableReason(PollOutcome.Changed, SummaryStatus.Ready)).toBeNull();
  });
});
