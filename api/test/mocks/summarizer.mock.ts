import { vi, type Mock } from 'vitest';
import type { ISummarizer } from '../../src/modules/summaries/interfaces/summary-request.interfaces.js';

export interface ISummarizerMock extends ISummarizer {
  summarize: Mock<ISummarizer['summarize']>;
}

export function createSummarizerMock(): ISummarizerMock {
  return { model: 'test-model', summarize: vi.fn<ISummarizer['summarize']>() };
}
