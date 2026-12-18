import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/__test__/**/*.{spec,int-spec}.ts'],
    env: parseEnv(readFileSync('.env.test', 'utf8')),
    clearMocks: true,
    restoreMocks: true,
    // Integration specs share one Postgres database, so files run one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
