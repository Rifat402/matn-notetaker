import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Module options read the environment on import, so it is set before any test file loads.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://unused:unused@127.0.0.1:1/unused',
      JWT_SECRET: 'api-test-secret-that-is-at-least-32-bytes-long',
      COOKIE_SECURE: 'false',
      SHAMELA_MIN_INTERVAL_MS: '0',
    },
  },
});
