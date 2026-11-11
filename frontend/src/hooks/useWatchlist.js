import { useCallback, useEffect, useMemo, useState } from 'react'
import { addToWatchlist, getWatchlist, removeFromWatchlist } from '../services/stockApi'

const NO_ITEMS = []

/**
 * The watchlist needs local state rather than useAsyncData because starring a stock has to
 * move it instantly. Changes apply optimistically and roll back if the request fails.
 */
export function useWatchlist({ token, isAuthenticated, simDate }) {
  const [loaded, setLoaded] = useState({ owner: null, items: NO_ITEMS })
  const [pendingTicker, setPendingTicker] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isAuthenticated) return

    let cancelled = false

    getWatchlist(token)
      .then((data) => {
        if (!cancelled) {
          setLoaded({ owner: token, items: Array.isArray(data) ? data : NO_ITEMS })
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message || 'Failed to load watchlist')
      })

    return () => {
      cancelled = true
    }
    // simDate isn't sent, but the prices that come back depend on it.
  }, [token, isAuthenticated, simDate])

  // Tagged by token, so logging out or switching accounts empties the list at once.
  const watchlist = loaded.owner === token ? loaded.items : NO_ITEMS

  const watchedTickers = useMemo(
    () => new Set(watchlist.map((item) => item.ticker)),
    [watchlist]
  )

  const applyChange = useCallback(
    (change) => {
      setLoaded((previous) => ({
        owner: token,
        items: change(previous.owner === token ? previous.items : NO_ITEMS),
      }))
    },
    [token]
  )

  const add = useCallback(
    async (stock) => {
      setError('')
      setPendingTicker(stock.ticker)
      applyChange((items) => [...items, stock])

      try {
        await addToWatchlist(token, stock.ticker)
      } catch (requestError) {
        applyChange((items) => items.filter((item) => item.ticker !== stock.ticker))
        setError(requestError.message || 'Failed to add to watchlist')
      } finally {
        setPendingTicker(null)
      }
    },
    [token, applyChange]
  )

  const remove = useCallback(
    async (ticker) => {
      setError('')
      setPendingTicker(ticker)

      const removed = watchlist.find((item) => item.ticker === ticker)
      applyChange((items) => items.filter((item) => item.ticker !== ticker))

      try {
        await removeFromWatchlist(token, ticker)
      } catch (requestError) {
        if (removed) applyChange((items) => [...items, removed])

        setError(requestError.message || 'Failed to remove from watchlist')
      } finally {
        setPendingTicker(null)
      }
    },
    [token, applyChange, watchlist]
  )

  return { watchlist, watchedTickers, pendingTicker, error, add, remove }
}
