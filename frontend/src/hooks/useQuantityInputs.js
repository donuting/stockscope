import { useCallback, useState } from 'react'
import { DEFAULT_TRADE_QUANTITY } from '../utils/constants'

export function useQuantityInputs() {
  const [quantities, setQuantities] = useState({})

  const getQuantity = useCallback(
    (ticker) => quantities[ticker] ?? DEFAULT_TRADE_QUANTITY,
    [quantities]
  )

  const setQuantity = useCallback((ticker, value) => {
    setQuantities((previous) => ({ ...previous, [ticker]: value }))
  }, [])

  return [getQuantity, setQuantity]
}
