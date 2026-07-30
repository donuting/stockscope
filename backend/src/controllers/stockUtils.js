import { createHttpError } from '../utils/httpErrors.js';
import { SIMULATOR_END_DATE } from '../data/simulatorConfig.js';

export const normalizeTicker = (ticker) => ticker.trim().toUpperCase();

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

// Prisma returns volume as a BigInt (SQL Server bigint), but res.json()
// can't serialize BigInt at all — it throws. Real daily volumes are
// nowhere close to Number.MAX_SAFE_INTEGER (~9 quadrillion), so
// converting back to a plain Number for API responses is lossless.
export const serializeStock = (stock) => ({ ...stock, volume: Number(stock.volume) });