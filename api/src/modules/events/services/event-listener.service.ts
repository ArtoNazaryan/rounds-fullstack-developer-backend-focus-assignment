import pg from 'pg';
import { z } from 'zod';
import { retryDelayMs } from '../../../common/helpers/backoff.helper.js';
import type { Logger } from '../../../config/logger.js';
import { EVENTS_CHANNEL, EventType } from '../enums/event-type.enum.js';
import type { IAppEvent, IEventListenerOptions } from '../interfaces/app-event.interfaces.js';
import type { TEventHandler } from '../types/event.types.js';

const MAX_RECONNECT_DELAY_MS = 30_000;

const appEventSchema = z.object({ type: z.enum(EventType), competitorId: z.string() });

/** LISTENs on its own connection (LISTEN is per session) and fans events out to subscribers in this process. */
export class EventListener {
  private client: pg.Client | undefined;
  private readonly handlers = new Set<TEventHandler>();
  private running = false;
  private reconnectAttempt = 0;
  private reconnectTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly options: IEventListenerOptions,
    private readonly logger: Logger,
  ) {}

  async start(): Promise<void> {
    this.running = true;
    await this.connect();
  }

  async stop(): Promise<void> {
    this.running = false;
    clearTimeout(this.reconnectTimer);
    const client = this.client;
    this.client = undefined;
    await client?.end().catch(() => undefined);
  }

  /** Returns the unsubscribe function. */
  subscribe(handler: TEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  get subscriberCount(): number {
    return this.handlers.size;
  }

  private async connect(): Promise<void> {
    const client = new pg.Client({ connectionString: this.options.databaseUrl });
    client.on('notification', (message) => this.dispatch(message.payload));
    client.on('error', (error) => this.handleDisconnect(client, error));
    client.on('end', () => this.handleDisconnect(client, new Error('connection ended')));
    try {
      await client.connect();
      await client.query(`LISTEN ${EVENTS_CHANNEL}`);
      this.client = client;
      this.reconnectAttempt = 0;
    } catch (error) {
      this.handleDisconnect(client, error);
    }
  }

  private dispatch(payload: string | undefined): void {
    const parsed = appEventSchema.safeParse(payload ? safeJsonParse(payload) : null);
    if (!parsed.success) {
      this.logger.warn({ payload }, '[EventListener] ignored malformed event');
      return;
    }
    const event: IAppEvent = parsed.data;
    for (const handler of this.handlers) handler(event);
  }

  /** Events sent while disconnected are lost; clients also refetch on reconnect, so nothing stays stale. */
  private handleDisconnect(client: pg.Client, error: unknown): void {
    if (this.client && this.client !== client) return;
    this.client = undefined;
    void client.end().catch(() => undefined);
    if (!this.running || this.reconnectTimer) return;

    this.reconnectAttempt += 1;
    const delayMs = retryDelayMs(this.reconnectAttempt, this.options.reconnectBaseMs, MAX_RECONNECT_DELAY_MS);
    this.logger.warn({ error, retryInMs: delayMs }, '[EventListener] lost connection; reconnecting');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      void this.connect();
    }, delayMs);
  }
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
