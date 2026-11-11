// Mirrors of backend rules, so forms and copy can use them without a round trip.
// utils/utils.test.js compares each one with the backend's own value and fails if they drift.
export const SIM_MIN_DATE = '2015-01-02'
export const SIM_MAX_DATE = '2025-12-30'
export const STARTING_CASH = 100_000
export const MAX_TRADE_QUANTITY = 1_000_000
export const MARKET_MOVERS_WINDOW_DAYS = 30
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 32
export const PASSWORD_MIN_LENGTH = 8
export const EMAIL_MAX_LENGTH = 254

export const MARKET_MOVERS_COUNT = 5

export const TICKER_SUGGESTION_LIMIT = 8

// A string because quantity inputs hold exactly what the user typed until submit.
export const DEFAULT_TRADE_QUANTITY = '1'

export const NO_VALUE_PLACEHOLDER = '—'
