/** The ticker roster: looking a stock up, and the admin upsert. Prices are only ever loaded by the backfill. */
import { prisma } from '../utils/database.js';
import { isValidTicker, normalizeTicker } from '../utils/stocks.js';
import { notFound } from '../utils/httpErrors.js';

/** Loads a roster row from client input. A malformed ticker never reaches the query or the message. */
export async function findStockOrThrow(rawTicker) {
  const ticker = normalizeTicker(rawTicker);
  if (!isValidTicker(ticker)) throw notFound('Stock not found');

  const stock = await prisma.stock.findUnique({
    where: { ticker },
    select: { ticker: true, name: true, sector: true },
  });
  if (!stock) throw notFound(`${ticker} not found`);

  return stock;
}

const optionalText = (value) => value?.trim() || null;

export function upsertStock({ ticker: rawTicker, name, sector }) {
  const ticker = normalizeTicker(rawTicker);
  const details = { name: optionalText(name), sector: optionalText(sector) };

  return prisma.stock.upsert({
    where: { ticker },
    update: details,
    create: { ticker, ...details },
    select: { ticker: true, name: true, sector: true, updatedAt: true },
  });
}
