import pg from 'pg';
import type { Logger } from '../../config/logger.js';

export interface ILeaderElectionOptions {
  databaseUrl: string;
  /** Any constant shared by every instance of this app. */
  lockKey: number;
  checkIntervalMs: number;
  onElected(): void | Promise<void>;
  onDemoted(): void | Promise<void>;
  logger: Logger;
}

/**
 * Exactly one instance runs the background jobs. Leadership is a Postgres session advisory lock: it
 * lives as long as its connection, so a crashed leader frees it and another instance takes over at its
 * next check. The lock needs its own connection, outside the TypeORM pool, because it belongs to a session.
 */
export class LeaderElection {
  private client: pg.Client | undefined;
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private leader = false;
  private checking: Promise<void> = Promise.resolve();

  constructor(private readonly options: ILeaderElectionOptions) {}

  get isLeader(): boolean {
    return this.leader;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.schedule(0);
  }

  async stop(): Promise<void> {
    this.running = false;
    clearTimeout(this.timer);
    await this.checking;
    if (this.leader) {
      await this.demote('shutdown');
      await this.client
        ?.query('SELECT pg_advisory_unlock($1)', [this.options.lockKey])
        .catch(() => undefined);
    }
    await this.disconnect();
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.checking = this.check().finally(() => {
        if (this.running) this.schedule(this.options.checkIntervalMs);
      });
    }, delayMs);
  }

  private async check(): Promise<void> {
    try {
      const client = await this.connect();
      if (this.leader) {
        // Still connected means we still hold the lock.
        await client.query('SELECT 1');
        return;
      }
      const result = await client.query<{ acquired: boolean }>(
        'SELECT pg_try_advisory_lock($1) AS acquired',
        [this.options.lockKey],
      );
      if (result.rows[0]?.acquired && this.running) await this.promote();
    } catch (error) {
      this.options.logger.warn({ error }, '[LeaderElection] check failed; reconnecting');
      await this.loseConnection();
    }
  }

  private async connect(): Promise<pg.Client> {
    if (this.client) return this.client;
    const client = new pg.Client({ connectionString: this.options.databaseUrl });
    // Without a listener a dropped connection would crash the process.
    client.on('error', (error) => {
      this.options.logger.warn({ error }, '[LeaderElection] connection error');
      void this.loseConnection();
    });
    await client.connect();
    this.client = client;
    return client;
  }

  private async promote(): Promise<void> {
    this.leader = true;
    this.options.logger.info('[LeaderElection] elected leader: starting background jobs');
    await this.options.onElected();
  }

  private async demote(reason: string): Promise<void> {
    this.leader = false;
    this.options.logger.info({ reason }, '[LeaderElection] stepping down: stopping background jobs');
    await this.options.onDemoted();
  }

  /** The lock went with the connection, so another instance may already lead: stop first. */
  private async loseConnection(): Promise<void> {
    if (this.leader) await this.demote('connection lost');
    await this.disconnect();
  }

  private async disconnect(): Promise<void> {
    const client = this.client;
    this.client = undefined;
    await client?.end().catch(() => undefined);
  }
}
