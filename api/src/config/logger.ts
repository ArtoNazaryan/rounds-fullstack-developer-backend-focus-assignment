import { pino, type Logger } from 'pino';
import type { TAppConfig } from './types/app-config.types.js';

export type { Logger };

export function createLogger(server: TAppConfig['server']): Logger {
  const pretty = server.nodeEnv === 'development';
  return pino({
    level: server.logLevel,
    ...(pretty ? { transport: { target: 'pino-pretty', options: { translateTime: 'SYS:HH:MM:ss' } } } : {}),
  });
}
