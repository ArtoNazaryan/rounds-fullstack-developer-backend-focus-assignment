import type { z } from 'zod';
import type { appConfigSchema } from '../app-config.schema.js';

export type TAppConfig = z.infer<typeof appConfigSchema>;
