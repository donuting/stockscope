import 'dotenv/config';
import { createHttpError } from '../utils/httpErrors.js';
import { SIMULATOR_END_DATE } from '../data/simulatorConfig.js';

// Utility functions for stock-related operations
export const normalizeTicker = (ticker) => ticker.trim().toUpperCase();

// Shared helper functions
export const formatDate = (date) => date.toISOString().slice(0, 10);

// Every asOf-aware endpoint parses the query param the same way:
// missing or invalid -> fall back to the dataset's latest date.
export const parseAsOf = (rawAsOf) => {
  const parsed = rawAsOf ? new Date(rawAsOf) : SIMULATOR_END_DATE;
  return Number.isNaN(parsed.getTime()) ? SIMULATOR_END_DATE : parsed;
};

export const parseQuantity = (value) => {
  const quantity = Number.parseInt(value, 10);

  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw createHttpError(400, '"quantity" must be a positive integer');
  }

  return quantity;
};

// Prisma returns volume as a BigInt now (SQL Server bigint), but
// res.json() can't serialize BigInt at all — it throws. Real daily
// volumes are nowhere close to Number.MAX_SAFE_INTEGER (~9 quadrillion),
// so converting back to a plain Number for API responses is lossless.
export const serializeStock = (stock) => ({ ...stock, volume: Number(stock.volume) });

// Simple in-memory cache utility
export function createCache(ttlMs) {
  const map = new Map();
  return {
    get: (key) => {
      const entry = map.get(key);
      if (!entry) return null;
      if (Date.now() - entry.cachedAt > ttlMs) {
        map.delete(key);
        return null;
      }
      return entry.value;
    },
    set: (key, value, timestamp = Date.now()) => {
      map.set(key, { value, cachedAt: timestamp });
    },
    delete: (key) => map.delete(key),
    clear: () => map.clear()
  };
}

// Cache for market movers data
export const marketMoversCache = createCache(60 * 1000 * 60); // 1 hour TTL