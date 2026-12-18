import { appConfigSchema } from './app-config.schema.js';
import type { TAppConfig } from './types/app-config.types.js';

/** Fails fast at startup and lists every invalid or missing variable at once. */
export function loadAppConfig(source: NodeJS.ProcessEnv = process.env): TAppConfig {
  const result = appConfigSchema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  throw new Error(
    `Invalid environment configuration (see api/.env.example):\n  - ${problems.join('\n  - ')}`,
  );
}
