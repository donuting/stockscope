/**
 * Market data, plus the admin roster write. Reads are priced at the caller's own
 * simDate when a token is sent and at the dataset's latest date for guests; the
 * request never chooses the date.
 */
import { toWholeNumber } from '../utils/stocks.js';
import { marketDateFor } from '../services/pricingService.js';
import { findStockOrThrow, upsertStock } from '../services/stockService.js';
import { getMarketMovers, getPriceHistory, getStockAnalysis, listPricedStocks } from '../services/marketService.js';
import {
  DEFAULT_RANGE,
  MARKET_MOVERS_DEFAULT_LIMIT,
  MARKET_MOVERS_MAX_LIMIT,
  RANGE_LOOKBACK_DAYS,
  YTD_RANGE,
} from '../config/market.js';

/** An unrecognized or repeated ?range falls back to the default. */
function parseRange(rawRange) {
  const range = typeof rawRange === 'string' ? rawRange.toUpperCase() : DEFAULT_RANGE;
  return range === YTD_RANGE || range in RANGE_LOOKBACK_DAYS ? range : DEFAULT_RANGE;
}

export const getStocks = async (req, res) => {
  res.json(await listPricedStocks(await marketDateFor(req.userId)));
};

export const getMovers = async (req, res) => {
  const requestedLimit = toWholeNumber(req.query.limit);
  const limit = requestedLimit > 0 ? Math.min(requestedLimit, MARKET_MOVERS_MAX_LIMIT) : MARKET_MOVERS_DEFAULT_LIMIT;
  res.json(await getMarketMovers(await marketDateFor(req.userId), limit));
};

export const getHistory = async (req, res) => {
  const { ticker } = await findStockOrThrow(req.params.ticker);
  const range = parseRange(req.query.range);
  res.json({ ticker, range, points: await getPriceHistory(ticker, range, await marketDateFor(req.userId)) });
};

export const getAnalysis = async (req, res) => {
  const stock = await findStockOrThrow(req.params.ticker);
  res.json({ ...stock, ...(await getStockAnalysis(stock.ticker, await marketDateFor(req.userId))) });
};

export const createOrUpdateStock = async (req, res) => {
  res.json(await upsertStock(req.body));
};
