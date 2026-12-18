import type { ReactElement } from 'react';
import { useLlmUsage } from '../hooks/useCompetitors';

export function LlmUsageNote(): ReactElement | null {
  const usage = useLlmUsage();
  if (!usage.data) return null;

  const { calls, cap } = usage.data;
  return (
    <p className="muted small">
      LLM calls today: {calls} / {cap}
      {calls >= cap && ' (daily cap reached: new changes show field diffs instead of summaries)'}
    </p>
  );
}
