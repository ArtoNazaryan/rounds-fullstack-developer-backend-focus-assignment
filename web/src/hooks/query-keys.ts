export const QUERY_KEYS = {
  competitors: ['competitors'] as const,
  snapshots: (id: string) => ['competitors', id, 'snapshots'] as const,
  llmUsage: ['llm-usage'] as const,
};
