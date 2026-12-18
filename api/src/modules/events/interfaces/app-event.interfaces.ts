import type { EventType } from '../enums/event-type.enum.js';

export interface IAppEvent {
  type: EventType;
  competitorId: string;
}

export interface IEventListenerOptions {
  databaseUrl: string;
  reconnectBaseMs: number;
}
