import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { PollOutcome } from '../enums/poll-outcome.enum.js';
import { ListingVersion } from './listing-version.entity.js';

@Entity({ name: 'polls' })
export class Poll {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text', name: 'competitor_id' })
  competitorId!: string;

  @Column({ type: 'timestamptz', name: 'polled_at' })
  polledAt!: Date;

  @Column({ type: 'text' })
  outcome!: PollOutcome;

  @Column({ type: 'bigint', name: 'version_id', nullable: true })
  versionId!: string | null;

  @ManyToOne(() => ListingVersion, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'version_id' })
  version?: ListingVersion | null;

  @Column({ type: 'bigint', name: 'previous_version_id', nullable: true })
  previousVersionId!: string | null;

  @ManyToOne(() => ListingVersion, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'previous_version_id' })
  previousVersion?: ListingVersion | null;

  @Column({ type: 'text', nullable: true })
  error!: string | null;
}
