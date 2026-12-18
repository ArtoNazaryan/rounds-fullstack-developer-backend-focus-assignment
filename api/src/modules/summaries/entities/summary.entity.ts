import { Column, Entity, PrimaryColumn } from 'typeorm';
import { SummaryStatus } from '../enums/summary-status.enum.js';
import type { ISummaryRequest } from '../interfaces/summary-request.interfaces.js';

@Entity({ name: 'summaries' })
export class Summary {
  @PrimaryColumn({ type: 'bigint', name: 'poll_id' })
  pollId!: string;

  @Column({ type: 'text', name: 'competitor_id' })
  competitorId!: string;

  @Column({ type: 'char', length: 64, name: 'previous_hash' })
  previousHash!: string;

  @Column({ type: 'char', length: 64, name: 'current_hash' })
  currentHash!: string;

  @Column({ type: 'jsonb' })
  request!: ISummaryRequest;

  @Column({ type: 'text' })
  status!: SummaryStatus;

  @Column({ type: 'text', nullable: true })
  text!: string | null;

  @Column({ type: 'integer', default: 0 })
  attempts!: number;

  @Column({ type: 'timestamptz', name: 'next_attempt_at', nullable: true })
  nextAttemptAt!: Date | null;

  @Column({ type: 'timestamptz', name: 'lease_until', nullable: true })
  leaseUntil!: Date | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @Column({ type: 'timestamptz', name: 'updated_at', default: () => 'now()' })
  updatedAt!: Date;
}
