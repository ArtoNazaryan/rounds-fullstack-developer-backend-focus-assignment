import type { PollOutcome } from '../enums/poll-outcome.enum.js';

/** Result of one poll: its outcome, or `skipped` when the competitor was removed mid-poll. */
export type TPollResult = PollOutcome | 'skipped';
