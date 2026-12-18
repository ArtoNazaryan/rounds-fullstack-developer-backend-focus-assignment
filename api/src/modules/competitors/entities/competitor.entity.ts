import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';
import { SourceStatus } from '../enums/source-status.enum.js';

// Column types are spelled out: tsx/esbuild does not emit decorator type metadata.
@Entity({ name: 'competitors' })
export class Competitor {
  @PrimaryColumn({ type: 'text' })
  id!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;

  /** Soft delete: history survives a remove, and re-adding the id brings it back. */
  @Column({ type: 'timestamptz', name: 'removed_at', nullable: true })
  removedAt!: Date | null;

  @Column({ type: 'text', name: 'source_status', default: SourceStatus.Unverified })
  sourceStatus!: SourceStatus;

  @Column({ type: 'timestamptz', name: 'next_poll_at', default: () => 'now()' })
  nextPollAt!: Date;

  /** Set while a poller works on this row, so two pollers never fetch the same competitor. */
  @Column({ type: 'timestamptz', name: 'poll_lease_until', nullable: true })
  pollLeaseUntil!: Date | null;

  @Column({ type: 'timestamptz', name: 'last_polled_at', nullable: true })
  lastPolledAt!: Date | null;

  @Column({ type: 'timestamptz', name: 'last_changed_at', nullable: true })
  lastChangedAt!: Date | null;

  /** First time the source returned a listing for this id; null means never found at source. */
  @Column({ type: 'timestamptz', name: 'first_listed_at', nullable: true })
  firstListedAt!: Date | null;
}
