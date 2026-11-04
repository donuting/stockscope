/** Pricing tickers as of a point in the simulated timeline. */
import { prisma } from '../utils/database.js';

const DAY_OVER_DAY_WINDOW = 2;

/** The next date in the dataset, which steps over weekends and holidays. Null past the end. */
export async function findTradingDayOnOrAfter(date) {
  const row = await prisma.priceHistory.findFirst({
    where: { date: { gte: date } },
    orderBy: { date: 'asc' },
    select: { date: true },
  });
  return row?.date ?? null;
}

/** Null, never 0, when there's nothing to compare: clients show that as "—" rather than "0.00%". */
export const percentChange = (current, previous) =>
  current != null && previous ? ((current - previous) / previous) * 100 : null;

/**
 * Current rows and previous closes for the latest trading day at or before `asOf`,
 * optionally limited to some tickers. Empty when the dataset has nothing that early.
 */
export async function loadDayOverDayPricing(asOf, tickers) {
  const dates = await prisma.priceHistory.groupBy({
    by: ['date'],
    where: { date: { lte: asOf } },
    orderBy: { date: 'desc' },
    take: DAY_OVER_DAY_WINDOW,
  });
  const [currentDate = null, previousDate = null] = dates.map((row) => row.date);

  if (!currentDate) return { currentDate, currentByTicker: new Map(), previousCloseByTicker: new Map() };

  const tickerFilter = tickers && { ticker: { in: tickers } };
  const [currentRows, previousRows] = await Promise.all([
    prisma.priceHistory.findMany({ where: { ...tickerFilter, date: currentDate } }),
    previousDate
      ? prisma.priceHistory.findMany({
          where: { ...tickerFilter, date: previousDate },
          select: { ticker: true, close: true },
        })
      : [],
  ]);

  return {
    currentDate,
    currentByTicker: new Map(currentRows.map((row) => [row.ticker, row])),
    previousCloseByTicker: new Map(previousRows.map((row) => [row.ticker, row.close])),
  };
}
