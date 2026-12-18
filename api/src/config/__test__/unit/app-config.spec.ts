import { describe, expect, it } from 'vitest';
import { loadAppConfig } from '../../app-config.js';

const VALID_ENV = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  HOST: '127.0.0.1',
  PORT: '3000',
  DATABASE_URL: 'postgres://localhost:5432/db',
  RUN_MIGRATIONS: 'true',
  SOURCE_BASE_URL: 'http://localhost:4002',
  SOURCE_TIMEOUT_MS: '10000',
  SOURCE_RATE_LIMIT_PER_SECOND: '4',
  SOURCE_MAX_RATE_LIMIT_RETRIES: '3',
  POLL_INTERVAL_SECONDS: '900',
  POLL_RETRY_SECONDS: '60',
  POLL_JITTER_RATIO: '0.1',
  POLL_CONCURRENCY: '10',
  POLL_TICK_MS: '1000',
  POLL_LEASE_SECONDS: '120',
  BACKGROUND_JOBS_ENABLED: 'true',
  LEADER_CHECK_MS: '5000',
  LLM_BASE_URL: 'http://localhost:4001/v1',
  LLM_API_KEY: 'mock-key',
  LLM_MODEL: 'mock-llm',
  LLM_TIMEOUT_MS: '15000',
  LLM_MAX_ATTEMPTS: '4',
  LLM_RETRY_BASE_MS: '2000',
  LLM_CONCURRENCY: '4',
  LLM_DAILY_CAP: '2000',
  SUMMARY_TICK_MS: '1000',
  RETENTION_DAYS: '90',
  RETENTION_INTERVAL_MINUTES: '60',
};

describe('loadAppConfig', () => {
  it('groups valid variables and coerces numbers', () => {
    const config = loadAppConfig(VALID_ENV);

    expect(config.server).toEqual({ nodeEnv: 'test', logLevel: 'silent', host: '127.0.0.1', port: 3000 });
  });

  it('parses boolean flags strictly', () => {
    expect(loadAppConfig(VALID_ENV).database.runMigrations).toBe(true);
    expect(() => loadAppConfig({ ...VALID_ENV, RUN_MIGRATIONS: 'yes' })).toThrow(/RUN_MIGRATIONS/);
  });

  it('lists every invalid variable in one error', () => {
    expect(() => loadAppConfig({ ...VALID_ENV, PORT: 'abc', LOG_LEVEL: 'loud' })).toThrow(
      /PORT[\s\S]*LOG_LEVEL|LOG_LEVEL[\s\S]*PORT/,
    );
  });
});
