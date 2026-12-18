import { z } from 'zod';

export const NODE_ENVS = ['development', 'production', 'test'] as const;
export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const positiveInt = z.coerce.number().int().positive();
const booleanFlag = z.enum(['true', 'false']).transform((value) => value === 'true');

/** Raw environment variables → typed, grouped config. Every variable is required: no hidden defaults. */
export const appConfigSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVS),
    LOG_LEVEL: z.enum(LOG_LEVELS),
    HOST: z.string().min(1),
    PORT: z.coerce.number().int().min(0).max(65_535),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    RUN_MIGRATIONS: booleanFlag,
    SOURCE_BASE_URL: z.url({ protocol: /^https?$/ }),
    SOURCE_TIMEOUT_MS: positiveInt,
    SOURCE_RATE_LIMIT_PER_SECOND: z.coerce.number().positive(),
    SOURCE_MAX_RATE_LIMIT_RETRIES: z.coerce.number().int().min(0),
    POLL_INTERVAL_SECONDS: positiveInt,
    POLL_RETRY_SECONDS: positiveInt,
    POLL_JITTER_RATIO: z.coerce.number().min(0).max(0.5),
    POLL_CONCURRENCY: positiveInt,
    POLL_TICK_MS: positiveInt,
    POLL_LEASE_SECONDS: positiveInt,
    BACKGROUND_JOBS_ENABLED: booleanFlag,
    LEADER_CHECK_MS: positiveInt,
    LLM_BASE_URL: z.url({ protocol: /^https?$/ }),
    LLM_API_KEY: z.string().min(1),
    LLM_MODEL: z.string().min(1),
    LLM_TIMEOUT_MS: positiveInt,
    LLM_MAX_ATTEMPTS: positiveInt,
    LLM_RETRY_BASE_MS: positiveInt,
    LLM_CONCURRENCY: positiveInt,
    LLM_DAILY_CAP: positiveInt,
    SUMMARY_TICK_MS: positiveInt,
    RETENTION_DAYS: positiveInt,
    RETENTION_INTERVAL_MINUTES: positiveInt,
  })
  .transform((env) => ({
    server: {
      nodeEnv: env.NODE_ENV,
      logLevel: env.LOG_LEVEL,
      host: env.HOST,
      port: env.PORT,
    },
    database: {
      url: env.DATABASE_URL,
      runMigrations: env.RUN_MIGRATIONS,
    },
    source: {
      baseUrl: env.SOURCE_BASE_URL,
      timeoutMs: env.SOURCE_TIMEOUT_MS,
      rateLimitPerSecond: env.SOURCE_RATE_LIMIT_PER_SECOND,
      maxRateLimitRetries: env.SOURCE_MAX_RATE_LIMIT_RETRIES,
    },
    poll: {
      intervalSeconds: env.POLL_INTERVAL_SECONDS,
      retrySeconds: env.POLL_RETRY_SECONDS,
      jitterRatio: env.POLL_JITTER_RATIO,
      concurrency: env.POLL_CONCURRENCY,
      tickMs: env.POLL_TICK_MS,
      leaseSeconds: env.POLL_LEASE_SECONDS,
    },
    jobs: {
      enabled: env.BACKGROUND_JOBS_ENABLED,
      leaderCheckMs: env.LEADER_CHECK_MS,
    },
    llm: {
      baseUrl: env.LLM_BASE_URL,
      apiKey: env.LLM_API_KEY,
      model: env.LLM_MODEL,
      timeoutMs: env.LLM_TIMEOUT_MS,
      maxAttempts: env.LLM_MAX_ATTEMPTS,
      retryBaseMs: env.LLM_RETRY_BASE_MS,
      concurrency: env.LLM_CONCURRENCY,
      dailyCap: env.LLM_DAILY_CAP,
      tickMs: env.SUMMARY_TICK_MS,
    },
    retention: {
      days: env.RETENTION_DAYS,
      intervalMinutes: env.RETENTION_INTERVAL_MINUTES,
    },
  }));
