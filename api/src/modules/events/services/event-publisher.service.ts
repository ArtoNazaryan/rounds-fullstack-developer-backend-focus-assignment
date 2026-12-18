import type { EntityManager } from 'typeorm';
import { EVENTS_CHANNEL } from '../enums/event-type.enum.js';
import type { IAppEvent } from '../interfaces/app-event.interfaces.js';

/**
 * Publishes through Postgres NOTIFY. Called inside the writer's transaction, so the event is delivered
 * only if the write commits, and it reaches every API instance, not just the leader that wrote it.
 */
export class EventPublisher {
  async publish(manager: EntityManager, event: IAppEvent): Promise<void> {
    await manager.query('SELECT pg_notify($1, $2)', [EVENTS_CHANNEL, JSON.stringify(event)]);
  }
}
