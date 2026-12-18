import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLlmDailyCap1797610000000 implements MigrationInterface {
  name = 'AddLlmDailyCap1797610000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // One counter per UTC day, shared by every instance: the cap holds however many API instances run.
    await queryRunner.query(`
      CREATE TABLE llm_usage (
        day   date    PRIMARY KEY,
        calls integer NOT NULL CHECK (calls >= 0)
      )`);
    await queryRunner.query(`ALTER TABLE summaries DROP CONSTRAINT summaries_status_check`);
    await queryRunner.query(`
      ALTER TABLE summaries ADD CONSTRAINT summaries_status_check
        CHECK (status IN ('pending', 'ready', 'failed', 'unusable', 'cap_reached'))`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE summaries SET status = 'failed' WHERE status = 'cap_reached'`);
    await queryRunner.query(`ALTER TABLE summaries DROP CONSTRAINT summaries_status_check`);
    await queryRunner.query(`
      ALTER TABLE summaries ADD CONSTRAINT summaries_status_check
        CHECK (status IN ('pending', 'ready', 'failed', 'unusable'))`);
    await queryRunner.query(`DROP TABLE llm_usage`);
  }
}
