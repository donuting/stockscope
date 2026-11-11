/** Market data as of a date: the roster with prices, market movers, and one ticker's history and stats. */
import { prisma } from '../utils/database.js';
import { createCache } from '../utils/cacheUtils.js';
import { addDaysUTC, startOfYearUTC, toDateOnlyString } from '../utils/dates.js';
import { notFound } from '../utils/httpErrors.js';
import { closeOnOrBefore, loadDayOverDayPricing, percentChange } from './pricingService.js';
import {
  FIFTY_TWO_WEEK_DAYS,
  MARKET_MOVERS_CACHE_MAX_ENTRIES,
  MARKET_MOVERS_CACHE_TTL_MS,
  MARKET_MOVERS_WINDOW_DAYS,
  MIN_POINTS_FOR_CHANGE,
  RANGE_LOOKBACK_DAYS,
  YTD_RANGE,
} from '../config/market.js';

const marketMoversCache = createCache(MARKET_MOVERS_CACHE_TTL_MS, MARKET_MOVERS_CACHE_MAX_ENTRIES);
const EMPTY_MOVERS = { windowStart: null, windowEnd: null, gainers: [], losers: [] };

/** Biggest gainer first; tickers with no change data go last rather than being dropped. */
function compareByDelta(a, b) {
  if (a.delta === null || b.delta === null) {
    return (a.delta === null) - (b.delta === null) || a.ticker.localeCompare(b.ticker);
  }
  return b.delta - a.delta || a.ticker.localeCompare(b.ticker);
}

export async function listPricedStocks(asOf) {
  const { currentDate, currentByTicker, previousCloseByTicker } = await loadDayOverDayPricing(asOf);
  if (!currentDate) return [];

  const stocks = await prisma.stock.findMany({ select: { ticker: true, name: true, sector: true } });

  const priced = stocks.map((stock) => {
    const current = currentByTicker.get(stock.ticker);
    return {
      ...stock,
      price: current?.close ?? null,
      high: current?.high ?? null,
      low: current?.low ?? null,
      volume: current ? Number(current.volume) : null,
      delta: percentChange(current?.close, previousCloseByTicker.get(stock.ticker)),
    };
  });

  return priced.sort(compareByDelta);
}

/** Gainers and losers over the trailing window, from one scan since they're the same work. */
async function computeMarketMovers(asOf, limit) {
  const recentDates = await prisma.priceHistory.groupBy({
    by: ['date'],
    where: { date: { lte: asOf } },
    orderBy: { date: 'desc' },
    take: MARKET_MOVERS_WINDOW_DAYS,
  });
  if (recentDates.length < MIN_POINTS_FOR_CHANGE) return EMPTY_MOVERS;

  const windowEnd = recentDates[0].date;
  const windowStart = recentDates.at(-1).date;

  const [stocks, rows] = await Promise.all([
    prisma.stock.findMany({ select: { ticker: true, name: true } }),
    prisma.priceHistory.findMany({
      where: { date: { gte: windowStart, lte: windowEnd } },
      orderBy: { date: 'asc' },
      select: { ticker: true, close: true },
    }),
  ]);

  const nameByTicker = new Map(stocks.map((stock) => [stock.ticker, stock.name]));
  const closesByTicker = Map.groupBy(rows, (row) => row.ticker);

  const movers = [...closesByTicker]
    .filter(([, series]) => series.length >= MIN_POINTS_FOR_CHANGE)
    .map(([ticker, series]) => {
      const closes = series.map((row) => row.close);
      return {
        ticker,
        name: nameByTicker.get(ticker) || ticker,
        price: closes.at(-1),
        pctChange: percentChange(closes.at(-1), closes[0]),
        sparkline: closes,
      };
    });

  return {
    windowStart,
    windowEnd,
    gainers: movers.toSorted((a, b) => b.pctChange - a.pctChange).slice(0, limit),
    losers: movers.toSorted((a, b) => a.pctChange - b.pctChange).slice(0, limit),
  };
}

/** Cached, because history never changes and every account on the same date gets the same answer. */
export async function getMarketMovers(asOf, limit) {
  const cacheKey = `${toDateOnlyString(asOf)}:${limit}`;
  const cached = marketMoversCache.get(cacheKey);
  if (cached) return cached;

  const movers = await computeMarketMovers(asOf, limit);
  marketMoversCache.set(cacheKey, movers);
  return movers;
}

export function getPriceHistory(ticker, range, asOf) {
  const start = range === YTD_RANGE ? startOfYearUTC(asOf) : addDaysUTC(asOf, -RANGE_LOOKBACK_DAYS[range]);

  return prisma.priceHistory.findMany({
    where: { ticker, date: { gte: start, lte: asOf } },
    orderBy: { date: 'asc' },
    select: { date: true, close: true },
  });
}

/** The latest bar at or before `asOf`, with trailing returns and the 52-week band measured from it. */
export async function getStockAnalysis(ticker, asOf) {
  const current = await prisma.priceHistory.findFirst({
    where: { ticker, date: { lte: asOf } },
    orderBy: { date: 'desc' },
  });
  if (!current) throw notFound(`No price data for ${ticker} on or before that date`);

  const { date, close: price, high, low, volume } = current;
  const returnOver = async (range) =>
    percentChange(price, await closeOnOrBefore(ticker, addDaysUTC(date, -RANGE_LOOKBACK_DAYS[range])));

  const [oneDay, oneWeek, oneMonth, sixMonths, oneYear, ytdRow, band] = await Promise.all([
    returnOver('1D'),
    returnOver('1W'),
    returnOver('1M'),
    returnOver('6M'),
    returnOver('1Y'),
    prisma.priceHistory.findFirst({
      where: { ticker, date: { gte: startOfYearUTC(date), lte: date } },
      orderBy: { date: 'asc' },
      select: { close: true },
    }),
    prisma.priceHistory.aggregate({
      where: { ticker, date: { gte: addDaysUTC(date, -FIFTY_TWO_WEEK_DAYS), lte: date } },
      _max: { high: true },
      _min: { low: true },
    }),
  ]);

  return {
    asOf: date,
    price,
    high,
    low,
    volume: Number(volume),
    returns: { oneDay, oneWeek, oneMonth, sixMonths, oneYear, ytd: percentChange(price, ytdRow?.close) },
    fiftyTwoWeek: { high: band._max.high ?? high, low: band._min.low ?? low },
  };
}
