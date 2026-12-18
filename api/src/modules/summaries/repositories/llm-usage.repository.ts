import type { DataSource } from 'typeorm';

const TODAY_UTC = `(now() AT TIME ZONE 'UTC')::date`;

export class LlmUsageRepository {
  constructor(private readonly dataSource: DataSource) {}

  async tryReserve(cap: number): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `INSERT INTO llm_usage (day, calls) VALUES (${TODAY_UTC}, 1)
       ON CONFLICT (day) DO UPDATE SET calls = llm_usage.calls + 1 WHERE llm_usage.calls < $1
       RETURNING calls`,
      [cap],
    );
    return rows.length > 0;
  }

  async today(): Promise<{ day: string; calls: number }> {
    const [row]: { day: string; calls: number }[] = await this.dataSource.query(
      `SELECT to_char(${TODAY_UTC}, 'YYYY-MM-DD') AS day,
              COALESCE((SELECT calls FROM llm_usage WHERE day = ${TODAY_UTC}), 0)::int AS calls`,
    );
    return row ?? { day: new Date().toISOString().slice(0, 10), calls: 0 };
  }
}
