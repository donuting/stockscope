/** Client-side trade checks, for a specific message without a round trip. The backend has the final say. */
import { pluralize } from './formatters'

/** Mirrors MAX_TRADE_QUANTITY in the backend's utils/stocks.js. */
export const MAX_TRADE_QUANTITY = 1_000_000

/**
 * Parses a quantity input, returning `{ quantity }` or `{ error }`. Digits only, because
 * a number input accepts '1e3', and an order should never differ from what was typed.
 */
export function parseTradeQuantity(rawValue) {
  const trimmed = String(rawValue ?? '').trim()
  const quantity = Number(trimmed)

  if (!/^\d+$/.test(trimmed) || quantity <= 0) return { error: 'Quantity must be a positive whole number.' }
  if (quantity > MAX_TRADE_QUANTITY) {
    return { error: `Quantity can be at most ${MAX_TRADE_QUANTITY.toLocaleString('en-US')}.` }
  }
  return { quantity }
}

export function validateSellQuantity(quantity, ownedQuantity, ticker) {
  if (quantity <= ownedQuantity) return null
  return `You only own ${ownedQuantity} ${pluralize(ownedQuantity, 'share')} of ${ticker}.`
}
