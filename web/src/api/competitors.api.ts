import type { ICompetitor } from '../interfaces/competitor.interfaces';
import type { ILlmUsage } from '../interfaces/llm-usage.interfaces';
import type { ISnapshot, ISnapshotPage } from '../interfaces/snapshot.interfaces';
import { request } from './http-client';

const COMPETITORS_PATH = '/api/competitors';

function competitorPath(id: string): string {
  return `${COMPETITORS_PATH}/${encodeURIComponent(id)}`;
}

export const competitorsApi = {
  list: (): Promise<ICompetitor[]> => request<ICompetitor[]>(COMPETITORS_PATH),

  add: (id: string): Promise<ICompetitor> =>
    request<ICompetitor>(COMPETITORS_PATH, { method: 'POST', body: JSON.stringify({ id }) }),

  remove: (id: string): Promise<void> => request<void>(competitorPath(id), { method: 'DELETE' }),

  snapshots: (id: string, page: ISnapshotPage): Promise<ISnapshot[]> => {
    const query = new URLSearchParams({ limit: String(page.limit) });
    if (page.before) query.set('before', page.before);
    return request<ISnapshot[]>(`${competitorPath(id)}/snapshots?${query.toString()}`);
  },

  llmUsage: (): Promise<ILlmUsage> => request<ILlmUsage>('/api/llm-usage'),
};

export const EVENTS_PATH = '/api/events';
