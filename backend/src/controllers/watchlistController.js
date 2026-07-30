import { prisma } from '../utils/database.js';
import { normalizeTicker, parseAsOf } from './stockUtils.js';


// req.userId is set by the authenticate middleware. Priced as of
// `asOf` (the frontend passes the logged-in user's simDate — see
// stockApi.js's getWatchlist), same "nearest trading day(s) <= asOf"
// pattern as getAllStocks, so a watched ticker's price moves with the
// simulation instead of always showing "today".
export const getWatchlist = async (req, res) => {
  try {
    const asOf = parseAsOf(req.query.asOf);

    const entries = await prisma.watchlist.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'asc' },
    });

    const tickers = entries.map((entry) => entry.ticker);

    if (tickers.length === 0) {
      return res.json([]);
    }

    const recentDates = await prisma.priceHistory.findMany({
      distinct: ['date'],
      where: { date: { lte: asOf } },
      orderBy: { date: 'desc' },
      take: 2,
      select: { date: true },
    });

    const [currentDate, previousDate] = recentDates.map((row) => row.date);

    const [stocks, currentRows, previousRows] = await Promise.all([
      prisma.stock.findMany({ where: { ticker: { in: tickers } }, select: { ticker: true, name: true } }),
      currentDate
        ? prisma.priceHistory.findMany({ where: { ticker: { in: tickers }, date: currentDate } })
        : Promise.resolve([]),
      previousDate
        ? prisma.priceHistory.findMany({
          where: { ticker: { in: tickers }, date: previousDate },
          select: { ticker: true, close: true },
        })
        : Promise.resolve([]),
    ]);

    const nameByTicker = new Map(stocks.map((stock) => [stock.ticker, stock.name]));
    const currentByTicker = new Map(currentRows.map((row) => [row.ticker, row]));
    const previousCloseByTicker = new Map(previousRows.map((row) => [row.ticker, row.close]));

    // A watched ticker can come back with no price for this date (data
    // integrity issue elsewhere, or the sim date predates that ticker's
    // history) — price/delta come back null rather than crashing, and
    // TopStocks.jsx already renders that as "—", not "0.00%".
    const items = entries.map((entry) => {
      const current = currentByTicker.get(entry.ticker);
      const previousClose = previousCloseByTicker.get(entry.ticker);
      const delta = current && previousClose ? ((current.close - previousClose) / previousClose) * 100 : null;

      return {
        ticker: entry.ticker,
        name: nameByTicker.get(entry.ticker) ?? entry.ticker,
        price: current?.close ?? null,
        delta,
      };
    });

    res.json(items);
  } catch (error) {
    console.error('Failed to fetch watchlist:', error);
    res.status(500).json({ error: 'Failed to fetch watchlist' });
  }
};

export const addToWatchlist = async (req, res) => {
  const ticker = typeof req.body.ticker === 'string' ? normalizeTicker(req.body.ticker) : '';

  if (!ticker) {
    return res.status(400).json({ error: 'Invalid watchlist payload', details: ['"ticker" is required'] });
  }

  try {
    const stock = await prisma.stock.findUnique({ where: { ticker } });

    if (!stock) {
      return res.status(404).json({ error: `${ticker} is not a tracked stock` });
    }

    // Upsert instead of create — adding an already-watched ticker is a
    // no-op, not an error the user needs to see.
    await prisma.watchlist.upsert({
      where: { userId_ticker: { userId: req.userId, ticker } },
      update: {},
      create: { userId: req.userId, ticker },
    });

    res.status(201).json({ ticker });
  } catch (error) {
    console.error('Failed to add to watchlist:', error);
    res.status(500).json({ error: 'Failed to add to watchlist' });
  }
};

export const removeFromWatchlist = async (req, res) => {
  const ticker = normalizeTicker(req.params.ticker);

  try {
    await prisma.watchlist.deleteMany({ where: { userId: req.userId, ticker } });
    res.json({ ticker });
  } catch (error) {
    console.error('Failed to remove from watchlist:', error);
    res.status(500).json({ error: 'Failed to remove from watchlist' });
  }
};

export default { getWatchlist, addToWatchlist, removeFromWatchlist };