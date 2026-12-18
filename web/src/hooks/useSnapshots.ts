import { useInfiniteQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query';
import { competitorsApi } from '../api/competitors.api';
import type { ISnapshot } from '../interfaces/snapshot.interfaces';
import { QUERY_KEYS } from './query-keys';

export const SNAPSHOT_PAGE_SIZE = 100;

export function olderPageCursor(lastPage: readonly ISnapshot[]): string | undefined {
  if (lastPage.length < SNAPSHOT_PAGE_SIZE) return undefined;
  return lastPage.at(-1)?.id;
}

export function useSnapshots(
  competitorId: string,
): UseInfiniteQueryResult<InfiniteData<ISnapshot[], string | null>> {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.snapshots(competitorId),
    queryFn: ({ pageParam }) =>
      competitorsApi.snapshots(competitorId, { limit: SNAPSHOT_PAGE_SIZE, before: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => olderPageCursor(lastPage),
  });
}
