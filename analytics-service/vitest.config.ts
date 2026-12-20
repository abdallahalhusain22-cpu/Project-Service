import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    env: { INTERNAL_API_KEY: 'test-internal-key', ANALYTICS_SERVICE_SECRET: 'test-analytics-secret' },
  },
});
