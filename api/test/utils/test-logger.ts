import { pino, type Logger } from 'pino';

/** Silent logger for specs: keeps test output readable. */
export function createTestLogger(): Logger {
  return pino({ level: 'silent' });
}
