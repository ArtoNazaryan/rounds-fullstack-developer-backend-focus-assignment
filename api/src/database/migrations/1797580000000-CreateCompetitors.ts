import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCompetitors1797580000000 implements MigrationInterface {
  name = 'CreateCompetitors1797580000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE competitors (
        id               text        PRIMARY KEY,
        created_at       timestamptz NOT NULL DEFAULT now(),
        removed_at       timestamptz,
        source_status    text        NOT NULL DEFAULT 'unverified'
                         CHECK (source_status IN ('unverified', 'listed', 'not_listed')),
        next_poll_at     timestamptz NOT NULL DEFAULT now(),
        poll_lease_until timestamptz,
        last_polled_at   timestamptz,
        last_changed_at  timestamptz
      )`);
    // The scheduler only ever looks for active competitors that are due.
    await queryRunner.query(
      `CREATE INDEX competitors_due_idx ON competitors (next_poll_at) WHERE removed_at IS NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE competitors`);
  }
}
