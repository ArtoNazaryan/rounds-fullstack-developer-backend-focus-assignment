import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePollHistory1797590000000 implements MigrationInterface {
  name = 'CreatePollHistory1797590000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Full listing content, stored once per distinct version instead of once per poll.
    await queryRunner.query(`
      CREATE TABLE listing_versions (
        id            bigserial   PRIMARY KEY,
        competitor_id text        NOT NULL REFERENCES competitors (id) ON DELETE CASCADE,
        content_hash  char(64)    NOT NULL,
        title         text        NOT NULL,
        tagline       text        NOT NULL,
        price         text        NOT NULL,
        description   text        NOT NULL,
        first_seen_at timestamptz NOT NULL
      )`);
    await queryRunner.query(
      `CREATE INDEX listing_versions_latest_idx ON listing_versions (competitor_id, id DESC)`,
    );

    // One small row per poll, whatever happened, so the timeline shows unchanged and failed polls too.
    await queryRunner.query(`
      CREATE TABLE polls (
        id                  bigserial   PRIMARY KEY,
        competitor_id       text        NOT NULL REFERENCES competitors (id) ON DELETE CASCADE,
        polled_at           timestamptz NOT NULL,
        outcome             text        NOT NULL
                            CHECK (outcome IN ('first', 'changed', 'unchanged', 'incomplete', 'not_listed', 'failed')),
        version_id          bigint      REFERENCES listing_versions (id) ON DELETE SET NULL,
        previous_version_id bigint      REFERENCES listing_versions (id) ON DELETE SET NULL,
        error               text
      )`);
    await queryRunner.query(
      `CREATE INDEX polls_timeline_idx ON polls (competitor_id, polled_at DESC, id DESC)`,
    );
    await queryRunner.query(`CREATE INDEX polls_polled_at_idx ON polls (polled_at)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE polls`);
    await queryRunner.query(`DROP TABLE listing_versions`);
  }
}
