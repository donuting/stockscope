import { prisma } from '../utils/database.js';
import { createCache } from '../utils/cacheUtils.js';
import { handleApiError } from '../utils/apiResponseHelper.js';
import { normalizeTicker, parseAsOf } from './stockUtils.js';

// Cache for market movers data (1 hour TTL)
const marketMoversCache = createCache(60 * 1000 * 60);

// All tracked stocks, priced as of `asOf` (defaults to the dataset's
// latest date). Moves with the simulation — the frontend passes the
// logged-in user's simDate here (see TopStocks.jsx), so Top Stocks
// updates every time they advance a day. Same "nearest trading day(s)
// <= asOf" idea as getMarketMovers below, just take(2) — current day
// and the one before it — instead of a 30-day window, since all we
// need here is a single day-over-day delta per ticker. price/delta
// come back null (not 0) when there's no prior day to diff against
// yet — the frontend already renders that as "—", not "0.00%".
export const getAllStocks = async (req, res) => {
  try {
    const asOf = parseAsOf(req.query.asOf);

    const recentDates = await prisma.priceHistory.findMany({
      distinct: ['date'],
      where: { date: { lte: asOf } },
      orderBy: { date: 'desc' },
      take: 2,
      select: { date: true },
    });

    const [currentDate, previousDate] = recentDates.map((row) => row.date);

    if (!currentDate) {
      return res.json([]);
    }

    const [stocks, currentRows, previousRows] = await Promise.all([
      prisma.stock.findMany({ select: { ticker: true, name: true, sector: true } }),
      prisma.priceHistory.findMany({ where: { date: currentDate } }),
      previousDate
        ? prisma.priceHistory.findMany({
          where: { date: previousDate },
          select: { ticker: true, close: true },
        })
        : Promise.resolve([]),
    ]);

    const currentByTicker = new Map(currentRows.map((row) => [row.ticker, row]));
    const previousCloseByTicker = new Map(previousRows.map((row) => [row.ticker, row.close]));

    const result = stocks.map((stock) => {
      const current = currentByTicker.get(stock.ticker);
      const previousClose = previousCloseByTicker.get(stock.ticker);
      const delta = current && previousClose ? ((current.close - previousClose) / previousClose) * 100 : null;

      return {
        ticker: stock.ticker,
        name: stock.name,
        sector: stock.sector,
        price: current?.close ?? null,
        high: current?.high ?? null,
        low: current?.low ?? null,
        volume: current ? Number(current.volume) : null,
        delta,
      };
    });

    // Biggest gainers first, same as before. A ticker with no price
    // data yet for this date sorts last instead of breaking the
    // comparator (localeCompare between two nulls would throw).
    result.sort((a, b) => {
      if (a.delta === null && b.delta === null) return a.ticker.localeCompare(b.ticker);
      if (a.delta === null) return 1;
      if (b.delta === null) return -1;
      return b.delta - a.delta || a.ticker.localeCompare(b.ticker);
    });

    res.json(result);
  } catch (error) {
    handleApiError(res, error, 'Failed to fetch stock records');
  }
};

// Top movers over the ~30 trading days ending at `asOf` (defaults to the
// dataset's latest date for guests). Computes gainers AND losers from a
// single scan — they're 90% the same underlying work (same window, same
// per-ticker series, just sorted oppositely), so doing it once instead
// of twice halves the DB work for this section.
export const getMarketMovers = async (req, res) => {
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 5, 20);

  try {
    const asOf = parseAsOf(req.query.asOf);

    const cacheKey = `${asOf.toISOString().slice(0, 10)}:${limit}`;
    const cached = marketMoversCache.get(cacheKey);

    if (cached) {
      return res.json(cached);
    }

    const WINDOW_SIZE = 30;

    const recentDates = await prisma.priceHistory.findMany({
      distinct: ['date'],
      where: { date: { lte: asOf } },
      orderBy: { date: 'desc' },
      take: WINDOW_SIZE,
      select: { date: true },
    });

    if (recentDates.length < 2) {
      const empty = { windowStart: null, windowEnd: null, gainers: [], losers: [] };
      marketMoversCache.set(cacheKey, empty);
      return res.json(empty);
    }

    const orderedDates = recentDates.map((row) => row.date).reverse(); // oldest -> newest
    const windowStart = orderedDates[0];
    const windowEnd = orderedDates[orderedDates.length - 1];

    const [stocks, rows] = await Promise.all([
      prisma.stock.findMany({ select: { ticker: true, name: true } }),
      prisma.priceHistory.findMany({
        where: { date: { gte: windowStart, lte: windowEnd } },
        orderBy: { date: 'asc' },
        select: { ticker: true, close: true },
      }),
    ]);

    const nameByTicker = new Map(stocks.map((stock) => [stock.ticker, stock.name]));

    const seriesByTicker = new Map();
    for (const row of rows) {
      if (!seriesByTicker.has(row.ticker)) {
        seriesByTicker.set(row.ticker, []);
      }
      seriesByTicker.get(row.ticker).push(row.close);
    }

    const allMovers = [...seriesByTicker.entries()]
      .filter(([, closes]) => closes.length >= 2)
      .map(([ticker, closes]) => {
        const first = closes[0];
        const last = closes[closes.length - 1];

        return {
          ticker,
          name: nameByTicker.get(ticker) || ticker,
          price: last,
          pctChange: ((last - first) / first) * 100,
          sparkline: closes,
        };
      });

    const gainers = [...allMovers].sort((a, b) => b.pctChange - a.pctChange).slice(0, limit);
    const losers = [...allMovers].sort((a, b) => a.pctChange - b.pctChange).slice(0, limit);

    const result = { windowStart, windowEnd, gainers, losers };
    marketMoversCache.set(cacheKey, result);
    res.json(result);
  } catch (error) {
    handleApiError(res, error, 'Failed to fetch market movers');
  }
};

const startOfYearUTC = (date) => new Date(Date.UTC(date.getUTCFullYear(), 0, 1));

const addDaysUTC = (date, days) => {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

const RANGE_DAYS = {
  '1W': 7,
  '1M': 30,
  '6M': 182,
  '1Y': 365,
};

// Daily close series for a ticker over a selected range, ending at
// `asOf`. Backs the Analysis page's chart. No 1-day option — this
// dataset is daily bars only (no intraday), so a "1 day" chart would
// just be a flat 2-point line, not a real chart.
export const getStockHistory = async (req, res) => {
  const ticker = normalizeTicker(req.params.ticker);
  const range = (req.query.range || '1W').toUpperCase();

  try {
    const stock = await prisma.stock.findUnique({ where: { ticker }, select: { ticker: true } });

    if (!stock) {
      return res.status(404).json({ error: `${ticker} not found` });
    }

    const asOf = parseAsOf(req.query.asOf);
    const startDate = range === 'YTD'
      ? startOfYearUTC(asOf)
      : addDaysUTC(asOf, -(RANGE_DAYS[range] ?? RANGE_DAYS['1W']));

    const rows = await prisma.priceHistory.findMany({
      where: { ticker, date: { gte: startDate, lte: asOf } },
      orderBy: { date: 'asc' },
      select: { date: true, close: true },
    });

    res.json({ ticker, range, points: rows });
  } catch (error) {
    handleApiError(res, error, 'Failed to fetch stock history');
  }
};

// Deep-dive on a single ticker: current price as of `asOf`, trailing
// returns over several timeframes, and the 52-week high/low range.
// Returns are null (shown as "N/A" by the frontend) rather than an error
// when there isn't enough history yet — very normal early in a
// simulation, e.g. a 1-year return simply doesn't exist yet for an
// account still in its first few months.
export const getStockAnalysis = async (req, res) => {
  const ticker = normalizeTicker(req.params.ticker);

  try {
    const stock = await prisma.stock.findUnique({
      where: { ticker },
      select: { ticker: true, name: true, sector: true },
    });

    if (!stock) {
      return res.status(404).json({ error: `${ticker} not found` });
    }

    const asOf = parseAsOf(req.query.asOf);

    const currentRow = await prisma.priceHistory.findFirst({
      where: { ticker, date: { lte: asOf } },
      orderBy: { date: 'desc' },
    });

    if (!currentRow) {
      return res.status(404).json({ error: `No price data for ${ticker} on or before that date` });
    }

    const currentDate = currentRow.date;
    const currentPrice = currentRow.close;

    const closeOnOrBefore = async (targetDate) => {
      const row = await prisma.priceHistory.findFirst({
        where: { ticker, date: { lte: targetDate } },
        orderBy: { date: 'desc' },
        select: { close: true },
      });
      return row?.close ?? null;
    };

    const pctChangeFrom = (basePrice) =>
      basePrice === null || basePrice === undefined ? null : ((currentPrice - basePrice) / basePrice) * 100;

    const yearStart = startOfYearUTC(currentDate);

    const [oneDayBase, oneWeekBase, oneMonthBase, sixMonthBase, oneYearBase, ytdRow, rangeAgg] = await Promise.all([
      closeOnOrBefore(addDaysUTC(currentDate, -1)),
      closeOnOrBefore(addDaysUTC(currentDate, -7)),
      closeOnOrBefore(addDaysUTC(currentDate, -30)),
      closeOnOrBefore(addDaysUTC(currentDate, -182)),
      closeOnOrBefore(addDaysUTC(currentDate, -365)),
      prisma.priceHistory.findFirst({
        where: { ticker, date: { gte: yearStart, lte: currentDate } },
        orderBy: { date: 'asc' },
        select: { close: true },
      }),
      prisma.priceHistory.aggregate({
        where: { ticker, date: { gte: addDaysUTC(currentDate, -365), lte: currentDate } },
        _max: { high: true },
        _min: { low: true },
      }),
    ]);

    res.json({
      ticker: stock.ticker,
      name: stock.name,
      sector: stock.sector,
      asOf: currentDate,
      price: currentPrice,
      high: currentRow.high,
      low: currentRow.low,
      volume: Number(currentRow.volume),
      returns: {
        oneDay: pctChangeFrom(oneDayBase),
        oneWeek: pctChangeFrom(oneWeekBase),
        oneMonth: pctChangeFrom(oneMonthBase),
        sixMonths: pctChangeFrom(sixMonthBase),
        oneYear: pctChangeFrom(oneYearBase),
        ytd: pctChangeFrom(ytdRow?.close ?? null),
      },
      fiftyTwoWeek: {
        high: rangeAgg._max.high ?? currentRow.high,
        low: rangeAgg._min.low ?? currentRow.low,
      },
    });
  } catch (error) {
    handleApiError(res, error, 'Failed to fetch stock analysis');
  }
};

export default {
  getAllStocks,
  getMarketMovers,
  getStockAnalysis,
  getStockHistory,
};