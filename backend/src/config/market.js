/** Tunables for the market-data endpoints. The dataset itself is in data/simulatorConfig.js. */

// Trading days in the Market Movers window. The frontend quotes this in its copy
// via its own MARKET_MOVERS_WINDOW_DAYS constant, so change both together.
export const MARKET_MOVERS_WINDOW_DAYS = 30;
export const MARKET_MOVERS_DEFAULT_LIMIT = 5;
export const MARKET_MOVERS_MAX_LIMIT = 20;

// Historical prices never change, so the TTL only bounds staleness after a
// backfill. Entries are capped because `asOf` and `limit` come from the client.
export const MARKET_MOVERS_CACHE_TTL_MS = 60 * 60 * 1000;
export const MARKET_MOVERS_CACHE_MAX_ENTRIES = 500;

/** Fewest closes that can express a change over time. */
export const MIN_POINTS_FOR_CHANGE = 2;

/** Calendar-day lookbacks, shared so the chart and the trailing return agree on "6M". YTD is computed. */
export const RANGE_LOOKBACK_DAYS = { '1D': 1, '1W': 7, '1M': 30, '6M': 182, '1Y': 365 };
export const YTD_RANGE = 'YTD';
export const DEFAULT_RANGE = '1W';
export const FIFTY_TWO_WEEK_DAYS = RANGE_LOOKBACK_DAYS['1Y'];
