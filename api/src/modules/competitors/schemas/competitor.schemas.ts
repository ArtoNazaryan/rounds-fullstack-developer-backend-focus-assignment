import { z } from 'zod';

const COMPETITOR_ID_MAX_LENGTH = 100;

export const competitorIdSchema = z
  .string()
  .trim()
  .min(1, 'id is required')
  .max(COMPETITOR_ID_MAX_LENGTH, `id must be at most ${COMPETITOR_ID_MAX_LENGTH} characters`)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'id may contain letters, digits, ".", "_" and "-"');

export const addCompetitorBodySchema = z.object({ id: competitorIdSchema });
