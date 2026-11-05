/** Helpers for ticker symbols and whole-number input. */

// The dataset's longest ticker is five characters and share classes use hyphens (BRK-B).
const TICKER_PATTERN = /^[A-Z0-9.-]{1,10}$/;
const WHOLE_NUMBER_PATTERN = /^\d{1,15}$/;

// Keeps an absurd order a clean 400 rather than an overflow in the database's 32-bit int column.
export const MAX_TRADE_QUANTITY = 1_000_000;

export const normalizeTicker = (ticker) => String(ticker ?? '').trim().toUpperCase();

export const isValidTicker = (value) => typeof value === 'string' && TICKER_PATTERN.test(normalizeTicker(value));

/** Accepts an integer or a string of digits, and nothing parseInt would half-read: not '1e3' or '12abc'. */
export function toWholeNumber(value) {
  if (typeof value === 'number') return Number.isSafeInteger(value) ? value : null;
  return typeof value === 'string' && WHOLE_NUMBER_PATTERN.test(value) ? Number(value) : null;
}
