import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const DEFAULT_API_URL = 'http://localhost:3000';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // The browser only ever talks to /api on its own origin: same setup as nginx in Docker.
      proxy: { '/api': { target: env.API_PROXY_TARGET || DEFAULT_API_URL, changeOrigin: true } },
    },
    test: {
      include: ['src/**/__test__/**/*.spec.{ts,tsx}'],
    },
  };
});
