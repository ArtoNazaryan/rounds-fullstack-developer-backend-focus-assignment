import type { EntityManager } from 'typeorm';
import { EVENTS_CHANNEL } from '../enums/event-type.enum.js';
import type { IAppEvent } from '../interfaces/app-event.interfaces.js';

export class EventPublisher {
  async publish(manager: EntityManager, event: IAppEvent): Promise<void> {
    await manager.query('SELECT pg_notify($1, $2)', [EVENTS_CHANNEL, JSON.stringify(event)]);
  }
}
