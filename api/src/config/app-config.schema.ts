import { z } from 'zod';

export const NODE_ENVS = ['development', 'production', 'test'] as const;
export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** Raw environment variables → typed, grouped config. Every variable is required: no hidden defaults. */
export const appConfigSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVS),
    LOG_LEVEL: z.enum(LOG_LEVELS),
    HOST: z.string().min(1),
    PORT: z.coerce.number().int().min(0).max(65_535),
  })
  .transform((env) => ({
    server: {
      nodeEnv: env.NODE_ENV,
      logLevel: env.LOG_LEVEL,
      host: env.HOST,
      port: env.PORT,
    },
  }));
