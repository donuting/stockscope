import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { getPortfolio, buyStock, sellStock } from '../services/stockApi'
import { formatPrice, formatDate } from '../utils/formatters'
import { SIM_MIN_DATE, SIM_MAX_DATE } from '../utils/constants'
import { useQuantityInputs } from '../hooks/useQuantityInputs'
import { useAsyncData } from '../hooks/useAsyncData'
import PageContainer from '../components/layout/PageContainer'

export default function Portfolio({ navigate }) {
  const { token, isAuthenticated, user, resetSimulation } = useAuth()
  const [actionError, setActionError] = useState('')
  const [getQuantity, setQuantity] = useQuantityInputs()
  const [buyingTicker, setBuyingTicker] = useState(null)
  const [newStartDate, setNewStartDate] = useState('')
  const [resetting, setResetting] = useState(false)

  // Bumped after a successful trade to force a refetch below, since the
  // trade itself doesn't change simDate or anything else already in the
  // fetch key.
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('login')
    }
  }, [isAuthenticated, navigate])

  // Re-fetches whenever the simulated date advances (triggered from the
  // Navbar's Next Day button, not from this component) or a trade bumps
  // reloadNonce — this is what keeps holdings/net worth in sync without
  // Portfolio and Navbar needing to coordinate directly.
  const requestKey = isAuthenticated ? `${user?.simDate ?? ''}|${reloadNonce}` : null
  const { data: portfolio, error, loading } = useAsyncData(requestKey, () => getPortfolio(token))

  const handleBuy = async (ticker) => {
    setActionError('')

    const quantity = Number.parseInt(getQuantity(ticker), 10)

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setActionError('Quantity must be a positive whole number.')
      return
    }

    setBuyingTicker(ticker)

    try {
      await buyStock(token, ticker, quantity)
      setReloadNonce((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Trade failed')
    } finally {
      setBuyingTicker(null)
    }
  }

  const handleSell = async (ticker, maxQuantity) => {
    setActionError('')

    const quantity = Number.parseInt(getQuantity(ticker), 10)

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setActionError('Quantity must be a positive whole number.')
      return
    }

    if (quantity > maxQuantity) {
      setActionError(`You only own ${maxQuantity} share${maxQuantity === 1 ? '' : 's'} of ${ticker}.`)
      return
    }

    try {
      await sellStock(token, ticker, quantity)
      setReloadNonce((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Trade failed')
    }
  }

  const handleResetSimulation = async () => {
    if (!newStartDate) {
      setActionError('Pick a date first.')
      return
    }

    const confirmed = window.confirm(
      `Restart your simulation on ${newStartDate}? This will reset your cash balance to $100,000 and permanently remove all current holdings and transaction history. This cannot be undone.`
    )

    if (!confirmed) {
      return
    }

    setActionError('')
    setResetting(true)
    const success = await resetSimulation(newStartDate)
    setResetting(false)

    if (success) {
      setNewStartDate('')
    } else {
      setActionError('Failed to reset simulation.')
    }
  }

  if (!isAuthenticated) {
    return null
  }

  if (loading) {
    return (
      <PageContainer>
        <p className="text-slate-400">Loading your portfolio...</p>
      </PageContainer>
    )
  }

  if (error) {
    return (
      <PageContainer>
        <p className="text-crypto-red">{error}</p>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <h2 className="text-2xl font-bold text-slate-50">
        {user?.username ? `${user.username}'s Portfolio` : 'Your Portfolio'}
      </h2>
      {user?.simDate && (
        <p className="mt-1 font-mono text-sm text-slate-400">Simulated date: {formatDate(user.simDate)}</p>
      )}

      <div className="mt-4 flex flex-col gap-4 rounded-lg border border-bg-card bg-bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left Column: Title and Subtext */}
        <div>
          <label htmlFor="newStartDate" className="block text-sm font-medium text-slate-300">
            Restart simulation on a different date.
          </label>
          <p className="mt-0.5 text-xs text-slate-400">
            This wipes your current holdings and cash balance back to $100,000 at the new start date.
          </p>
        </div>

        {/* Right Column: Controls grouped together */}
        <div className="flex items-center gap-3">
          <input
            id="newStartDate"
            type="date"
            value={newStartDate}
            onChange={(event) => setNewStartDate(event.target.value)}
            min={SIM_MIN_DATE}
            max={SIM_MAX_DATE}
            className="rounded-md border border-slate-700 bg-bg-dark px-3 py-2 text-slate-50 focus:border-crypto-green focus:outline-none"
          />
          <button
            type="button"
            onClick={handleResetSimulation}
            disabled={resetting}
            className="rounded-md border border-crypto-red px-4 py-2 text-sm font-semibold text-crypto-red transition-colors hover:bg-crypto-red hover:text-slate-50 disabled:opacity-50"
          >
            {resetting ? 'Resetting…' : 'Reset Simulation'}
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-bg-card bg-bg-card p-4">
          <p className="text-sm text-slate-400">Cash Balance</p>
          <p className="mt-1 font-mono text-xl text-slate-50">{formatPrice(portfolio.totals.cashBalance)}</p>
        </div>
        <div className="rounded-lg border border-bg-card bg-bg-card p-4">
          <p className="text-sm text-slate-400">Holdings Value</p>
          <p className="mt-1 font-mono text-xl text-slate-50">{formatPrice(portfolio.totals.holdingsValue)}</p>
        </div>
        <div className="rounded-lg border border-bg-card bg-bg-card p-4">
          <p className="text-sm text-slate-400">Net Worth</p>
          <p className="mt-1 font-mono text-xl text-crypto-green">{formatPrice(portfolio.totals.netWorth)}</p>
        </div>
      </div>

      {actionError && <p className="mt-4 text-crypto-red">{actionError}</p>}

      <table className="mt-8 w-full border-collapse">
        <thead>
          <tr className="text-left text-slate-400">
            <th className="px-4 py-3.5">Ticker</th>
            <th className="px-4 py-3.5 text-right">Quantity</th>
            <th className="px-4 py-3.5 text-right">Avg Price</th>
            <th className="px-4 py-3.5 text-right">Market Value</th>
            <th className="px-4 py-3.5 text-right">Unrealized P&amp;L</th>
            <th className="px-4 py-3.5 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="border-t border-bg-card">
          {portfolio.holdings.map((holding) => (
            <tr key={holding.ticker} className="border-b border-bg-card">
              <td className="px-4 py-4 font-mono font-semibold text-slate-50">{holding.ticker}</td>
              <td className="px-4 py-4 text-right font-mono text-slate-50">{holding.quantity}</td>
              <td className="px-4 py-4 text-right font-mono text-slate-50">{formatPrice(holding.averagePrice)}</td>
              <td className="px-4 py-4 text-right font-mono text-slate-50">{formatPrice(holding.marketValue)}</td>
              <td
                className={`px-4 py-4 text-right font-mono ${
                  holding.unrealizedPnl >= 0 ? 'text-crypto-green' : 'text-crypto-red'
                }`}
              >
                {formatPrice(holding.unrealizedPnl)}
              </td>
              <td className="px-4 py-4">
                <div className="flex items-center justify-end gap-2">
                  <input
                    type="number"
                    min="1"
                    value={getQuantity(holding.ticker)}
                    onChange={(event) => setQuantity(holding.ticker, event.target.value)}
                    className="w-16 rounded-md border border-slate-700 bg-bg-dark px-2 py-1 text-right font-mono text-sm text-slate-50 focus:border-crypto-green focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleBuy(holding.ticker)}
                    disabled={buyingTicker === holding.ticker}
                    className="rounded-md border border-crypto-green px-3 py-1 text-sm text-crypto-green transition-colors hover:bg-crypto-green hover:text-bg-dark disabled:opacity-50"
                  >
                    {buyingTicker === holding.ticker ? 'Buying…' : 'Buy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSell(holding.ticker, holding.quantity)}
                    className="rounded-md border border-crypto-red px-3 py-1 text-sm text-crypto-red transition-colors hover:bg-crypto-red hover:text-slate-50"
                  >
                    Sell
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {portfolio.holdings.length === 0 && (
            <tr>
              <td colSpan="6" className="px-4 py-4 text-slate-400">
                No holdings yet — buy something from Top Stocks.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </PageContainer>
  )
}