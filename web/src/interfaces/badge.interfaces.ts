import type { TBadgeTone } from '../types/badge.types';

export interface IBadge {
  label: string;
  tone: TBadgeTone;
  /** Longer explanation shown on hover. */
  title: string;
}
