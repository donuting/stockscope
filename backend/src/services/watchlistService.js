/** A user's watched tickers, priced the same way as the stock list. */
import { prisma } from '../utils/database.js';
import { normalizeTicker } from '../utils/stocks.js';
import { loadDayOverDayPricing, percentChange } from './pricingService.js';
import { findStockOrThrow } from './stockService.js';

export async function listWatchlist(userId, asOf) {
  const entries = await prisma.watchlist.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  if (entries.length === 0) return [];

  const tickers = entries.map((entry) => entry.ticker);
  const [stocks, { currentByTicker, previousCloseByTicker }] = await Promise.all([
    prisma.stock.findMany({ where: { ticker: { in: tickers } }, select: { ticker: true, name: true } }),
    loadDayOverDayPricing(asOf, tickers),
  ]);
  const nameByTicker = new Map(stocks.map((stock) => [stock.ticker, stock.name]));

  // Entries drive the output, so a ticker with no price on this date still appears, with nulls.
  return tickers.map((ticker) => ({
    ticker,
    name: nameByTicker.get(ticker) ?? ticker,
    price: currentByTicker.get(ticker)?.close ?? null,
    delta: percentChange(currentByTicker.get(ticker)?.close, previousCloseByTicker.get(ticker)),
  }));
}

/** An upsert, so re-adding a watched ticker is a no-op and a client retry is harmless. */
export async function addToWatchlist(userId, rawTicker) {
  const { ticker } = await findStockOrThrow(rawTicker);

  await prisma.watchlist.upsert({
    where: { userId_ticker: { userId, ticker } },
    update: {},
    create: { userId, ticker },
  });
  return ticker;
}

/** deleteMany, so removing something not on the list succeeds quietly. */
export async function removeFromWatchlist(userId, rawTicker) {
  const ticker = normalizeTicker(rawTicker);
  await prisma.watchlist.deleteMany({ where: { userId, ticker } });
  return ticker;
}
