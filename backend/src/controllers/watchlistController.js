/** The authenticated user's watchlist. Entries are priced as of `asOf`, like Trending Stocks. */
import { prisma } from '../utils/database.js';
import { normalizeTicker } from '../utils/stocks.js';
import { parseAsOf } from '../utils/dates.js';
import { loadDayOverDayPricing, percentChange } from '../services/pricingService.js';
import { findStockOrThrow } from '../services/stockService.js';

export const getWatchlist = async (req, res) => {
  const entries = await prisma.watchlist.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'asc' } });
  if (entries.length === 0) return res.json([]);

  const tickers = entries.map((entry) => entry.ticker);
  const [stocks, { currentByTicker, previousCloseByTicker }] = await Promise.all([
    prisma.stock.findMany({ where: { ticker: { in: tickers } }, select: { ticker: true, name: true } }),
    loadDayOverDayPricing(parseAsOf(req.query.asOf), tickers),
  ]);
  const nameByTicker = new Map(stocks.map((stock) => [stock.ticker, stock.name]));

  // Entries drive the output, so a ticker with no price on this date still appears, with nulls.
  res.json(
    tickers.map((ticker) => ({
      ticker,
      name: nameByTicker.get(ticker) ?? ticker,
      price: currentByTicker.get(ticker)?.close ?? null,
      delta: percentChange(currentByTicker.get(ticker)?.close, previousCloseByTicker.get(ticker)),
    }))
  );
};

/** An upsert, so re-adding a watched ticker is a no-op and a client retry is harmless. */
export const addToWatchlist = async (req, res) => {
  const { ticker } = await findStockOrThrow(req.body.ticker);

  await prisma.watchlist.upsert({
    where: { userId_ticker: { userId: req.userId, ticker } },
    update: {},
    create: { userId: req.userId, ticker },
  });

  res.status(201).json({ ticker });
};

/** deleteMany, so removing something not on the list succeeds quietly. */
export const removeFromWatchlist = async (req, res) => {
  const ticker = normalizeTicker(req.params.ticker);
  await prisma.watchlist.deleteMany({ where: { userId: req.userId, ticker } });
  res.json({ ticker });
};
