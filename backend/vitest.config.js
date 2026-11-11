import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    // config/env.js validates these at import time. Tests never touch a
    // real database (utils/database.js is mocked in every test that would),
    // so placeholder values are all that's needed.
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      JWT_SECRET: 'test-secret-that-is-at-least-thirty-two-characters-long',
      ADMIN_API_KEY: 'test-admin-key',
      // One trusted hop, so tests can pose as different clients with X-Forwarded-For.
      TRUST_PROXY: '1',
      NODE_ENV: 'test',
    },
    // Each file gets a fresh module graph, so the in-memory rate limiters
    // and caches start empty per file.
    isolate: true,
  },
});
