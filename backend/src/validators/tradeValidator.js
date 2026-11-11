/** Buy and sell orders. Validators return a list of problems, empty when valid. */
import { MAX_TRADE_QUANTITY } from '../config/simulator.js';
import { parseDateOnly } from '../utils/dates.js';
import { toWholeNumber } from '../utils/stocks.js';
import { isMissing } from './common.js';
import { tickerErrors } from './stockValidator.js';

/** Zero, negative, fractional and non-numeric quantities all fail here, before any money moves. */
function quantityErrors(rawQuantity) {
  if (isMissing(rawQuantity)) return ['"quantity" is required'];
  const quantity = toWholeNumber(rawQuantity);
  if (quantity === null || quantity <= 0) return ['"quantity" must be a positive whole number'];
  if (quantity > MAX_TRADE_QUANTITY) return [`"quantity" must be at most ${MAX_TRADE_QUANTITY.toLocaleString('en-US')}`];
  return [];
}

/** `simDate` is the date the client priced the order at, which the trade checks against the account's. */
export const validateTradePayload = ({ ticker, quantity, simDate }) => [
  ...tickerErrors(ticker),
  ...quantityErrors(quantity),
  ...(parseDateOnly(simDate) ? [] : ['"simDate" must be the YYYY-MM-DD date the order was priced at']),
];
