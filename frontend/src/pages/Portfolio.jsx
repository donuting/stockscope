/**
 * Cash, holdings value, net worth, inline buy/sell, recent trades, and restarting the simulation.
 * Holdings are priced at simDate, which the navbar advances, so the fetch is keyed on it.
 */
import { useEffect, useState } from 'react'
import { getPortfolio, getTransactions } from '../services/stockApi'
import { deltaToneClass, formatDate, formatPrice, formatWholePrice } from '../utils/formatters'
import { parseTradeQuantity, validateSellQuantity } from '../utils/trade'
import { SIM_MAX_DATE, SIM_MIN_DATE, STARTING_CASH } from '../utils/constants'
import { useAuth } from '../hooks/useAuth'
import { useAsyncData } from '../hooks/useAsyncData'
import { useQuantityInputs } from '../hooks/useQuantityInputs'
import PageContainer from '../components/layout/PageContainer'
import TradeHistory from '../components/stocks/TradeHistory'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import QuantityInput from '../components/ui/QuantityInput'
import StatusMessage from '../components/ui/StatusMessage'
import TextInput from '../components/ui/TextInput'
import { Table, TableBody, TableEmptyRow, TableHead, Td, Th, Tr } from '../components/ui/Table'

const TABLE_COLUMNS = ['Quantity', 'Avg Price', 'Market Value', 'Unrealized P&L', 'Action']
const TABLE_COLUMN_COUNT = TABLE_COLUMNS.length + 1

function TotalsTile({ label, value, highlight = false }) {
  return (
    <Card padding="md" elevated={highlight}>
      <p className="text-xs text-ink-subtle">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{formatPrice(value)}</p>
    </Card>
  )
}

function ResetSimulationPanel({ onReset }) {
  const [newStartDate, setNewStartDate] = useState('')
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState('')

  const handleReset = async () => {
    if (!newStartDate) return setError('Pick a date first.')

    const confirmed = window.confirm(
      `Restart your simulation on ${newStartDate}? This will reset your cash balance to ` +
        `${formatWholePrice(STARTING_CASH)} and permanently remove all current holdings and ` +
        `transaction history. This cannot be undone.`
    )
    if (!confirmed) return

    setError('')
    setResetting(true)

    try {
      await onReset(newStartDate)
      setNewStartDate('')
    } catch (requestError) {
      setError(requestError.message || 'Failed to reset simulation.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <Card padding="md" className="mt-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label htmlFor="newStartDate" className="block text-sm font-medium text-ink-muted">
            Restart simulation on a different date.
          </label>
          <p className="mt-1 text-xs text-ink-subtle">
            This wipes your current holdings and resets your cash balance to{' '}
            {formatWholePrice(STARTING_CASH)} at the new start date.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <TextInput
            id="newStartDate"
            type="date"
            value={newStartDate}
            onChange={(event) => setNewStartDate(event.target.value)}
            min={SIM_MIN_DATE}
            max={SIM_MAX_DATE}
            fullWidth={false}
          />
          <Button variant="danger" onClick={handleReset} loading={resetting} loadingLabel="Resetting…">
            Reset Simulation
          </Button>
        </div>
      </div>
      <StatusMessage tone="error" className="mt-3 text-sm">
        {error}
      </StatusMessage>
    </Card>
  )
}

function HoldingRow({ holding, quantity, onQuantityChange, pending, onBuy, onSell }) {
  const { ticker } = holding

  return (
    <Tr>
      <Td className="font-semibold text-ink">
        {ticker}
      </Td>
      <Td align="right" className="text-ink">
        {holding.quantity}
      </Td>
      <Td align="right" className="text-ink">
        {formatPrice(holding.averagePrice)}
      </Td>
      <Td align="right" className="text-ink">
        {formatPrice(holding.marketValue)}
      </Td>
      <Td align="right" className={deltaToneClass(holding.unrealizedPnl)}>
        {formatPrice(holding.unrealizedPnl)}
      </Td>
      <Td>
        <div className="flex items-center justify-end gap-2">
          <QuantityInput ticker={ticker} value={quantity} onValueChange={onQuantityChange} />
          <Button variant="buy" size="sm" onClick={onBuy} disabled={pending}>
            Buy
          </Button>
          <Button variant="sell" size="sm" onClick={onSell} disabled={pending}>
            Sell
          </Button>
        </div>
      </Td>
    </Tr>
  )
}

export default function Portfolio({ navigate }) {
  const { token, isAuthenticated, user, resetSimulation, trade } = useAuth()
  const [actionError, setActionError] = useState('')
  const [getQuantity, setQuantity] = useQuantityInputs()
  const [pendingTicker, setPendingTicker] = useState(null)
  // Bumped after a trade, which changes holdings without changing simDate.
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    if (!isAuthenticated) navigate('login')
  }, [isAuthenticated, navigate])

  // The last result stays on screen while the next loads, so a trade doesn't blank the page.
  const requestKey = isAuthenticated ? `${user?.simDate ?? ''}|${reloadNonce}` : null
  const { data, error } = useAsyncData(requestKey, async () => {
    const [portfolio, transactions] = await Promise.all([getPortfolio(token), getTransactions(token)])
    return { portfolio, transactions }
  })

  const submitTrade = async (side, holding) => {
    const { ticker } = holding
    const { quantity, error: quantityError } = parseTradeQuantity(getQuantity(ticker))
    const problem = quantityError ?? (side === 'sell' ? validateSellQuantity(quantity, holding.quantity, ticker) : null)

    setActionError(problem ?? '')
    if (problem) return

    setPendingTicker(ticker)
    try {
      await trade(side, ticker, quantity)
      setReloadNonce((count) => count + 1)
    } catch (requestError) {
      setActionError(requestError.message || 'Trade failed')
    } finally {
      setPendingTicker(null)
    }
  }

  if (!isAuthenticated) return null

  if (!data) {
    return (
      <PageContainer>
        <StatusMessage tone={error ? 'error' : 'loading'}>{error || 'Loading your portfolio...'}</StatusMessage>
      </PageContainer>
    )
  }

  const { totals, holdings } = data.portfolio

  return (
    <PageContainer>
      <h1 className="text-2xl font-semibold text-ink">
        {user?.username ? `${user.username}'s Portfolio` : 'Your Portfolio'}
      </h1>
      {user?.simDate && (
        <p className="mt-1 text-sm text-ink-subtle">
          Simulated date: <span className="tabular-nums text-ink-muted">{formatDate(user.simDate)}</span>
        </p>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <TotalsTile label="Cash Balance" value={totals.cashBalance} />
        <TotalsTile label="Holdings Value" value={totals.holdingsValue} />
        <TotalsTile label="Net Worth" value={totals.netWorth} highlight />
      </div>
      <StatusMessage tone="error" className="mt-4">
        {actionError}
      </StatusMessage>
      <h2 className="mt-10 text-base font-semibold text-ink">Holdings</h2>
      <Table className="mt-4">
        <TableHead>
          <Th>Ticker</Th>
          {TABLE_COLUMNS.map((column) => (
            <Th key={column} align="right">
              {column}
            </Th>
          ))}
        </TableHead>
        <TableBody>
          {holdings.map((holding) => (
            <HoldingRow
              key={holding.ticker}
              holding={holding}
              quantity={getQuantity(holding.ticker)}
              onQuantityChange={(value) => setQuantity(holding.ticker, value)}
              pending={pendingTicker === holding.ticker}
              onBuy={() => submitTrade('buy', holding)}
              onSell={() => submitTrade('sell', holding)}
            />
          ))}
          {holdings.length === 0 && (
            <TableEmptyRow colSpan={TABLE_COLUMN_COUNT}>No holdings yet — buy something from Top Stocks.</TableEmptyRow>
          )}
        </TableBody>
      </Table>
      <TradeHistory transactions={data.transactions} />
      <ResetSimulationPanel onReset={resetSimulation} />
    </PageContainer>
  )
}
