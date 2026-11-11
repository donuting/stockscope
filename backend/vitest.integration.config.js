import 'dotenv/config';
import { defineConfig } from 'vitest/config';

const TEST_TIMEOUT_MS = 60_000;
const { TEST_DATABASE_URL, DATABASE_URL } = process.env;
const hostOf = (url) => new URL(url).hostname.replace('-pooler', '');

if (!TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL to a disposable database, such as a Neon branch.');
if (DATABASE_URL && hostOf(DATABASE_URL) === hostOf(TEST_DATABASE_URL)) {
  throw new Error('TEST_DATABASE_URL is the same database as DATABASE_URL. Use a disposable branch.');
}

export default defineConfig({
  test: {
    environment: 'node',
    include: ['integration/**/*.test.js'],
    testTimeout: TEST_TIMEOUT_MS,
    hookTimeout: TEST_TIMEOUT_MS,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'integration-secret-that-is-at-least-thirty-two-characters',
      NODE_ENV: 'test',
    },
  },
});
