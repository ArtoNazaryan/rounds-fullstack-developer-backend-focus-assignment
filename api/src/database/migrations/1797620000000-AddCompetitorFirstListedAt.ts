import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCompetitorFirstListedAt1797620000000 implements MigrationInterface {
  name = 'AddCompetitorFirstListedAt1797620000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // When the source first returned a listing: tells "delisted for now" apart from "never found at source".
    await queryRunner.query(`ALTER TABLE competitors ADD COLUMN first_listed_at timestamptz`);
    await queryRunner.query(`
      UPDATE competitors c
         SET first_listed_at = (SELECT min(v.first_seen_at) FROM listing_versions v WHERE v.competitor_id = c.id)`);
    await queryRunner.query(
      `UPDATE competitors SET first_listed_at = created_at WHERE first_listed_at IS NULL AND source_status = 'listed'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE competitors DROP COLUMN first_listed_at`);
  }
}
