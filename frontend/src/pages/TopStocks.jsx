import { useEffect, useMemo, useState } from 'react'
import { formatPrice, formatDate } from '../utils/formatters'
import { getStocks, buyStock, getWatchlist, addToWatchlist, removeFromWatchlist } from '../services/stockApi'
import { useAuth } from '../context/AuthContext'
import PageContainer from '../components/layout/PageContainer'

export default function TopStocks({ navigate }) {
  const { token, isAuthenticated, user } = useAuth()
  const [stocks, setStocks] = useState([])
  const [watchlist, setWatchlist] = useState([]) // full stock objects, not just tickers
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [quantities, setQuantities] = useState({}) // ticker -> quantity string, defaults to 1
  const [buyingTicker, setBuyingTicker] = useState(null)
  const [watchingTicker, setWatchingTicker] = useState(null)
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    let isMounted = true

    const loadStocks = async () => {
      try {
        const [stockData, watchlistData] = await Promise.all([
          getStocks(user?.simDate),
          isAuthenticated ? getWatchlist(token, user?.simDate) : Promise.resolve([]),
        ])

        if (!isMounted) {
          return
        }

        setStocks(stockData)
        setWatchlist(watchlistData)
      } catch (requestError) {
        if (!isMounted) {
          return
        }

        setError(requestError.message || 'Failed to load stock data')
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadStocks()

    return () => {
      isMounted = false
    }
  }, [isAuthenticated, token, user?.simDate])

  const watchedTickers = useMemo(() => new Set(watchlist.map((item) => item.ticker)), [watchlist])

  // ~500 rows total — filtering in memory is instant and doesn't need a
  // backend search endpoint. Revisit only if the roster grows a lot.
  // Watched tickers are excluded here — that's what makes "Watch" feel
  // like moving a row, not just duplicating it into a second list.
  const filteredStocks = useMemo(() => {
    const query = search.trim().toLowerCase()

    return stocks.filter((stock) => {
      if (watchedTickers.has(stock.ticker)) {
        return false
      }

      if (!query) {
        return true
      }

      return stock.ticker.toLowerCase().includes(query) || (stock.name || '').toLowerCase().includes(query)
    })
  }, [stocks, search, watchedTickers])

  // delta is null when there's no prior day to diff against yet (e.g. a
  // brand-new user whose simDate sits at the very start of the simulation).
  // Treat that as "no change data" rather than coercing it into a number.
  const formatDelta = (delta) => (delta == null ? '—' : `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}%`)

  const getQuantity = (ticker) => quantities[ticker] ?? '1'

  const setQuantity = (ticker, value) => {
    setQuantities((previous) => ({ ...previous, [ticker]: value }))
  }

  const handleBuy = async (ticker) => {
    if (!isAuthenticated) {
      navigate('login')
      return
    }

    const quantity = Number.parseInt(getQuantity(ticker), 10)

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setFeedback('Quantity must be a positive whole number.')
      return
    }

    setBuyingTicker(ticker)
    setFeedback('')

    try {
      await buyStock(token, ticker, quantity)
      setFeedback(`Bought ${quantity} share${quantity === 1 ? '' : 's'} of ${ticker}.`)
    } catch (requestError) {
      setFeedback(requestError.message || 'Trade failed')
    } finally {
      setBuyingTicker(null)
    }
  }

  const handleWatch = async (stock) => {
    if (!isAuthenticated) {
      navigate('login')
      return
    }

    setWatchingTicker(stock.ticker)
    setFeedback('')

    // Optimistic: move it into the watchlist immediately (which also
    // removes it from Trending Stocks via the filter above), roll back
    // if the request actually fails.
    setWatchlist((previous) => [...previous, stock])

    try {
      await addToWatchlist(token, stock.ticker)
    } catch (requestError) {
      setWatchlist((previous) => previous.filter((item) => item.ticker !== stock.ticker))
      setFeedback(requestError.message || 'Failed to add to watchlist')
    } finally {
      setWatchingTicker(null)
    }
  }

  const handleUnwatch = async (ticker) => {
    setWatchlist((previous) => previous.filter((item) => item.ticker !== ticker))

    try {
      await removeFromWatchlist(token, ticker)
    } catch (requestError) {
      setFeedback(requestError.message || 'Failed to remove from watchlist')
    }
  }

  return (
    <PageContainer>
      {isAuthenticated && (
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <span className="text-crypto-green">★</span>
            <h2 className="text-xl font-bold text-slate-50">Your Watchlist</h2>
          </div>

          {watchlist.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">
              You can add your own curated list of stocks here — click{' '}
              <span className="text-crypto-green">★ Watch</span> next to any stock below to add it.
            </p>
          ) : (
            <div className="mt-3 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
              {watchlist.map((stock) => {
                const hasDelta = stock.delta != null
                const positive = hasDelta && stock.delta >= 0

                return (
                  <div
                    key={stock.ticker}
                    className="group relative w-44 shrink-0 rounded-lg border border-bg-card bg-bg-card px-4 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleUnwatch(stock.ticker)}
                      aria-label={`Remove ${stock.ticker} from watchlist`}
                      className="absolute right-2 top-2 text-slate-500 opacity-0 transition-opacity hover:text-crypto-red group-hover:opacity-100"
                    >
                      ✕
                    </button>
                    <p className="font-mono text-sm font-bold text-slate-50">{stock.ticker}</p>
                    <p className="mb-2 truncate text-xs text-slate-400" title={stock.name}>
                      {stock.name}
                    </p>
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono text-sm text-slate-50">{formatPrice(stock.price)}</span>
                      <span
                        className={`font-mono text-xs font-medium ${
                          hasDelta ? (positive ? 'text-crypto-green' : 'text-crypto-red') : 'text-slate-500'
                        }`}
                      >
                        {formatDelta(stock.delta)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      <h2 className="text-2xl font-bold text-slate-50">Trending Stocks</h2>
      <p className="mt-2 text-slate-400">
        This list comes from the Node API, with mock data as a fallback when the database is empty.
      </p>
      {isAuthenticated && user?.simDate && (
        <p className="mt-1 text-sm text-slate-500">
          Prices below reflect your current simulated date —{' '}
          <span className="font-mono text-slate-400">{formatDate(user.simDate)}</span>'s close.
        </p>
      )}

      <input
        type="text"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by ticker or company name..."
        className="mt-4 w-full max-w-sm rounded-md border border-slate-700 bg-bg-dark px-3 py-2 text-slate-50 focus:border-crypto-green focus:outline-none"
      />

      {loading && <p className="mt-4 text-slate-400">Loading stock data...</p>}
      {!loading && error && <p className="mt-4 text-crypto-red">{error}</p>}
      {feedback && <p className="mt-4 text-slate-300">{feedback}</p>}

      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="px-4 py-3.5">Asset</th>
            <th className="px-4 py-3.5 text-right">Price</th>
            <th className="px-4 py-3.5 text-right">24h Change</th>
            <th className="px-4 py-3.5 text-right">Trade</th>
          </tr>
        </thead>
        <tbody className="border-t border-bg-card">
          {filteredStocks.map((stock) => (
            <tr
              key={stock.ticker}
              className="border-b border-bg-card transition-colors hover:bg-slate-800/50"
            >
              <td className="px-4 py-4">
                <span className="font-mono font-semibold text-slate-50">{stock.ticker}</span>
                <span className="ml-3 text-slate-400">{stock.name || 'Stored stock record'}</span>
              </td>
              <td className="px-4 py-4 text-right font-mono text-slate-50">
                {formatPrice(stock.price)}
              </td>
              <td
                className={`px-4 py-4 text-right font-mono ${
                  stock.delta == null ? 'text-slate-500' : stock.delta >= 0 ? 'text-crypto-green' : 'text-crypto-red'
                }`}
              >
                {formatDelta(stock.delta)}
              </td>
              <td className="px-4 py-4">
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleWatch(stock)}
                    disabled={watchingTicker === stock.ticker}
                    title="Add to watchlist"
                    className="rounded-md border border-slate-700 px-2 py-1 text-sm text-slate-400 transition-colors hover:border-crypto-green hover:text-crypto-green disabled:opacity-50"
                  >
                    ★
                  </button>
                  <input
                    type="number"
                    min="1"
                    value={getQuantity(stock.ticker)}
                    onChange={(event) => setQuantity(stock.ticker, event.target.value)}
                    className="w-16 rounded-md border border-slate-700 bg-bg-dark px-2 py-1 text-right font-mono text-sm text-slate-50 focus:border-crypto-green focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleBuy(stock.ticker)}
                    disabled={buyingTicker === stock.ticker}
                    className="rounded-md border border-crypto-green px-3 py-1 text-sm text-crypto-green transition-colors hover:bg-crypto-green hover:text-bg-dark disabled:opacity-50"
                  >
                    {buyingTicker === stock.ticker ? 'Buying…' : isAuthenticated ? 'Buy' : 'Log in to buy'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {!loading && !error && filteredStocks.length === 0 ? (
            <tr>
              <td colSpan="4" className="px-4 py-4 text-slate-400">
                {stocks.length === 0 ? 'No stock records found.' : `No matches for "${search}".`}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </PageContainer>
  )
}