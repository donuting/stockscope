// Must match SIMULATOR_START_DATE / SIMULATOR_END_DATE in the backend's data/simulatorConfig.js.
export const SIM_MIN_DATE = '2015-01-02'
export const SIM_MAX_DATE = '2025-12-31'

// Mirrors the backend's DEFAULT_CASH_BALANCE, so copy doesn't hardcode "$100,000".
export const STARTING_CASH = 100_000

export const MARKET_MOVERS_COUNT = 5
// Mirrors the backend's config/market.js.
export const MARKET_MOVERS_WINDOW_DAYS = 30

export const TICKER_SUGGESTION_LIMIT = 8

// A string because quantity inputs hold exactly what the user typed until submit.
export const DEFAULT_TRADE_QUANTITY = '1'

export const NO_VALUE_PLACEHOLDER = '—'
