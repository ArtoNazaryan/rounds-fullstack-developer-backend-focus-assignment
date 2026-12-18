import { z } from 'zod';

export const TIMELINE_DEFAULT_LIMIT = 100;
export const TIMELINE_MAX_LIMIT = 500;

export const timelineQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(TIMELINE_MAX_LIMIT).default(TIMELINE_DEFAULT_LIMIT),
  before: z
    .string()
    .regex(/^\d+$/, 'before must be a snapshot id')
    .optional()
    .transform((value) => value ?? null),
});
