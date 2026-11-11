/**
 * A stand-in for the Prisma client: every model method the app calls is a
 * `vi.fn()` the test can program, and `$transaction` runs its callback
 * against the same object (as the real one does with a transactional
 * client).
 *
 * Used through vi.mock in place of src/utils/database.js, so no test ever
 * opens a database connection or needs a generated Prisma client.
 */
import { vi } from 'vitest';

const MODEL_METHODS = [
  'findUnique',
  'findFirst',
  'findMany',
  'create',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
  'count',
  'groupBy',
  'aggregate',
];

const MODELS = ['user', 'stock', 'priceHistory', 'holding', 'transaction', 'watchlist'];

export function createMockPrisma() {
  const client = {};

  for (const model of MODELS) {
    client[model] = Object.fromEntries(MODEL_METHODS.map((method) => [method, vi.fn()]));
  }

  client.$transaction = vi.fn(async (callback) => callback(client));
  client.$queryRaw = vi.fn();
  client.$disconnect = vi.fn();

  return client;
}

/** Resets every mock on the client back to an unprogrammed vi.fn(). */
export function resetMockPrisma(client) {
  for (const model of MODELS) {
    for (const method of MODEL_METHODS) {
      client[model][method].mockReset();
    }
  }

  client.$queryRaw.mockReset();
  client.$transaction.mockReset();
  client.$transaction.mockImplementation(async (callback) => callback(client));
}
