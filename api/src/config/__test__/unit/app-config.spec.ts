import { describe, expect, it } from 'vitest';
import { loadAppConfig } from '../../app-config.js';

const VALID_ENV = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  HOST: '127.0.0.1',
  PORT: '3000',
  DATABASE_URL: 'postgres://localhost:5432/db',
  RUN_MIGRATIONS: 'true',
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
