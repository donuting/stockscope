import { useState } from 'react'

/**
 * Backs the little quantity <input> next to each row in a stock table
 * (TopStocks' Buy column, Portfolio's Sell column). Each row gets its
 * own text value, keyed by ticker, defaulting to '1' until touched.
 *
 * Kept as a string (not a number) while typing, same as before — callers
 * are responsible for parsing/validating on submit.
 */
export function useQuantityInputs() {
  const [quantities, setQuantities] = useState({})

  const getQuantity = (ticker) => quantities[ticker] ?? '1'

  const setQuantity = (ticker, value) => {
    setQuantities((previous) => ({ ...previous, [ticker]: value }))
  }

  return [getQuantity, setQuantity]
}
