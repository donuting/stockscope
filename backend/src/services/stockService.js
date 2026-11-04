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
