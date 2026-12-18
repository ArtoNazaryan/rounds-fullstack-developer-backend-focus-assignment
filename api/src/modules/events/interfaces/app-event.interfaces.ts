import type { EventType } from '../enums/event-type.enum.js';

/** Kept tiny on purpose: clients only learn *what* changed and refetch it through the normal API. */
export interface IAppEvent {
  type: EventType;
  competitorId: string;
}

export interface IEventListenerOptions {
  databaseUrl: string;
  /** First reconnect delay; doubles up to a cap. */
  reconnectBaseMs: number;
}
