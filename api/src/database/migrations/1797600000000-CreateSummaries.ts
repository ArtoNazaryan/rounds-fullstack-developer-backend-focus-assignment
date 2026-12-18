import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSummaries1797600000000 implements MigrationInterface {
  name = 'CreateSummaries1797600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // One row per changed poll. It is also the work queue: pending rows are claimed by the summary job,
    // so an LLM outage only delays summaries and never touches the poll itself.
    await queryRunner.query(`
      CREATE TABLE summaries (
        poll_id         bigint      PRIMARY KEY REFERENCES polls (id) ON DELETE CASCADE,
        competitor_id   text        NOT NULL,
        previous_hash   char(64)    NOT NULL,
        current_hash    char(64)    NOT NULL,
        request         jsonb       NOT NULL,
        status          text        NOT NULL CHECK (status IN ('pending', 'ready', 'failed', 'unusable')),
        text            text,
        attempts        integer     NOT NULL DEFAULT 0,
        next_attempt_at timestamptz,
        lease_until     timestamptz,
        error           text,
        updated_at      timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT summaries_text_only_when_ready CHECK ((text IS NOT NULL) = (status = 'ready'))
      )`);
    await queryRunner.query(
      `CREATE INDEX summaries_queue_idx ON summaries (next_attempt_at) WHERE status = 'pending'`,
    );

    // The same change (A -> B) seen again, by any competitor, reuses its summary instead of a paid call.
    await queryRunner.query(`
      CREATE TABLE summary_cache (
        previous_hash char(64)    NOT NULL,
        current_hash  char(64)    NOT NULL,
        model         text        NOT NULL,
        text          text        NOT NULL,
        created_at    timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (previous_hash, current_hash, model)
      )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE summary_cache`);
    await queryRunner.query(`DROP TABLE summaries`);
  }
}
