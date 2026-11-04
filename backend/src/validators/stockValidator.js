/** Roster, trade, and watchlist payloads. Validators return a list of problems, empty when valid. */
import { isValidTicker, MAX_TRADE_QUANTITY, toWholeNumber } from '../utils/stocks.js';

const ROSTER_TEXT_MAX_LENGTH = 200;

const isMissing = (value) => value === undefined || value === null || value === '';

function tickerErrors(ticker) {
  if (isMissing(ticker)) return ['"ticker" is required'];
  return isValidTicker(ticker) ? [] : ['"ticker" must be 1-10 letters, digits, dots, or hyphens'];
}

function rosterTextErrors(field, value) {
  if (isMissing(value)) return [];
  if (typeof value !== 'string') return [`"${field}" must be a string`];
  if (value.length > ROSTER_TEXT_MAX_LENGTH) return [`"${field}" must be at most ${ROSTER_TEXT_MAX_LENGTH} characters`];
  return [];
}

function quantityErrors(rawQuantity) {
  if (isMissing(rawQuantity)) return ['"quantity" is required'];
  const quantity = toWholeNumber(rawQuantity);
  if (quantity === null || quantity <= 0) return ['"quantity" must be a positive whole number'];
  if (quantity > MAX_TRADE_QUANTITY) return [`"quantity" must be at most ${MAX_TRADE_QUANTITY.toLocaleString('en-US')}`];
  return [];
}

export const validateStockPayload = ({ ticker, name, sector }) => [
  ...tickerErrors(ticker),
  ...rosterTextErrors('name', name),
  ...rosterTextErrors('sector', sector),
];

export const validateTradePayload = ({ ticker, quantity }) => [...tickerErrors(ticker), ...quantityErrors(quantity)];

export const validateWatchlistPayload = ({ ticker }) => tickerErrors(ticker);
