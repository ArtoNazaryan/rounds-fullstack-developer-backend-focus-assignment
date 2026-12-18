import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'listing_versions' })
export class ListingVersion {
  /** bigserial: pg returns bigint as a string so it never loses precision. */
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text', name: 'competitor_id' })
  competitorId!: string;

  @Column({ type: 'char', length: 64, name: 'content_hash' })
  contentHash!: string;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text' })
  tagline!: string;

  @Column({ type: 'text' })
  price!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'timestamptz', name: 'first_seen_at' })
  firstSeenAt!: Date;
}
