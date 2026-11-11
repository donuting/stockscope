/** Roster and watchlist payloads. Validators return a list of problems, empty when valid. */
import { isValidTicker } from '../utils/stocks.js';
import { isMissing } from './common.js';

const ROSTER_TEXT_MAX_LENGTH = 200;

export function tickerErrors(ticker) {
  if (isMissing(ticker)) return ['"ticker" is required'];
  return isValidTicker(ticker) ? [] : ['"ticker" must be 1-10 letters, digits, dots, or hyphens'];
}

function rosterTextErrors(field, value) {
  if (isMissing(value)) return [];
  if (typeof value !== 'string') return [`"${field}" must be a string`];
  if (value.length > ROSTER_TEXT_MAX_LENGTH) return [`"${field}" must be at most ${ROSTER_TEXT_MAX_LENGTH} characters`];
  return [];
}

export const validateStockPayload = ({ ticker, name, sector }) => [
  ...tickerErrors(ticker),
  ...rosterTextErrors('name', name),
  ...rosterTextErrors('sector', sector),
];

export const validateWatchlistPayload = ({ ticker }) => tickerErrors(ticker);
