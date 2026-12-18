import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { competitorsApi } from '../api/competitors.api';
import type { ICompetitor } from '../interfaces/competitor.interfaces';
import type { ILlmUsage } from '../interfaces/llm-usage.interfaces';
import { QUERY_KEYS } from './query-keys';

export function useCompetitors(): UseQueryResult<ICompetitor[]> {
  return useQuery({ queryKey: QUERY_KEYS.competitors, queryFn: competitorsApi.list });
}

export function useAddCompetitor(): UseMutationResult<ICompetitor, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: competitorsApi.add,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.competitors }),
  });
}

export function useRemoveCompetitor(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: competitorsApi.remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.competitors }),
  });
}

export function useLlmUsage(): UseQueryResult<ILlmUsage> {
  return useQuery({ queryKey: QUERY_KEYS.llmUsage, queryFn: competitorsApi.llmUsage });
}
