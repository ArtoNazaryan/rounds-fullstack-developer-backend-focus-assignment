import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { competitorsApi } from '../api/competitors.api';
import type { ISnapshot } from '../interfaces/snapshot.interfaces';
import { QUERY_KEYS } from './query-keys';

export function useSnapshots(competitorId: string): UseQueryResult<ISnapshot[]> {
  return useQuery({
    queryKey: QUERY_KEYS.snapshots(competitorId),
    queryFn: () => competitorsApi.snapshots(competitorId),
  });
}
