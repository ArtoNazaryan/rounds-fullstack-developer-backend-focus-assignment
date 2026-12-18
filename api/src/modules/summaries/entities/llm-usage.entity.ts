import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'llm_usage' })
export class LlmUsage {
  /** UTC day, as YYYY-MM-DD. */
  @PrimaryColumn({ type: 'date' })
  day!: string;

  @Column({ type: 'integer' })
  calls!: number;
}
