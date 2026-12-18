import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'summary_cache' })
export class SummaryCacheEntry {
  @PrimaryColumn({ type: 'char', length: 64, name: 'previous_hash' })
  previousHash!: string;

  @PrimaryColumn({ type: 'char', length: 64, name: 'current_hash' })
  currentHash!: string;

  @PrimaryColumn({ type: 'text' })
  model!: string;

  @Column({ type: 'text' })
  text!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;
}
