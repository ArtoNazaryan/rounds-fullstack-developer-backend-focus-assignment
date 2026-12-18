import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { EVENTS_PATH } from '../api/competitors.api';
import { QUERY_KEYS } from './query-keys';

const EVENT_TYPES = ['poll.recorded', 'summary.updated'] as const;

interface ILiveEvent {
  competitorId: string;
}

function parseEvent(data: string): ILiveEvent | null {
  try {
    const parsed: unknown = JSON.parse(data);
    if (typeof parsed === 'object' && parsed !== null && 'competitorId' in parsed) {
      const competitorId = parsed.competitorId;
      return typeof competitorId === 'string' ? { competitorId } : null;
    }
  } catch {
    // ignored: a malformed event only means no refresh
  }
  return null;
}

/**
 * Subscribes to the server's event stream and refetches what an event says changed. The browser
 * reconnects on its own; after a reconnect everything is refetched, since events may have been missed.
 */
export function useLiveUpdates(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource(EVENTS_PATH);
    let hadError = false;

    const onEvent = (message: MessageEvent<string>): void => {
      const event = parseEvent(message.data);
      if (!event) return;
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.snapshots(event.competitorId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.competitors });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.llmUsage });
    };

    for (const type of EVENT_TYPES) source.addEventListener(type, onEvent);
    source.addEventListener('error', () => {
      hadError = true;
    });
    source.addEventListener('open', () => {
      if (hadError) void queryClient.invalidateQueries();
      hadError = false;
    });

    return () => source.close();
  }, [queryClient]);
}
