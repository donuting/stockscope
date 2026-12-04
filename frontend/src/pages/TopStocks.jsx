/**
 * The full roster priced at the user's simulated date, with the watchlist above it.
 * Watched stocks leave the main table, so starring feels like moving the row up.
 * Guests can browse and search; buying or watching sends them to the login page.
 */
import { useMemo, useState } from 'react'
import { getStocks } from '../services/stockApi'
import { formatDate, formatPrice, pluralize } from '../utils/formatters'
import { searchStocks } from '../utils/stockSearch'
import { parseTradeQuantity } from '../utils/trade'
import { useAuth } from '../hooks/useAuth'
import { useAsyncData } from '../hooks/useAsyncData'
import { useQuantityInputs } from '../hooks/useQuantityInputs'
import { useWatchlist } from '../hooks/useWatchlist'
import PageContainer from '../components/layout/PageContainer'
import WatchlistStrip from '../components/stocks/WatchlistStrip'
import Button from '../components/ui/Button'
import DeltaValue from '../components/ui/DeltaValue'
import QuantityInput from '../components/ui/QuantityInput'
import StarIcon from '../components/ui/StarIcon'
import StatusMessage, { AsyncStatus } from '../components/ui/StatusMessage'
import TextInput from '../components/ui/TextInput'
import { Table, TableBody, TableEmptyRow, TableHead, Td, Th, Tr } from '../components/ui/Table'

const TABLE_COLUMN_COUNT = 4

function StockRow({ stock, quantity, onQuantityChange, watchPending, onWatch, buying, onBuy, buyLabel }) {
  const { ticker, name, price, delta } = stock

  return (
    <Tr hoverable>
      <Td className="min-w-48">
        <span className="font-semibold text-ink">{ticker}</span>
        <span className="ml-3 text-ink-subtle">{name || 'Stored stock record'}</span>
      </Td>
      <Td align="right" className="text-ink">
        {formatPrice(price)}
      </Td>
      <Td align="right">
        <DeltaValue value={delta} />
      </Td>
      <Td>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={onWatch}
            disabled={watchPending}
            title="Add to watchlist"
            aria-label={`Add ${ticker} to watchlist`}
            className="hover:text-accent-text"
          >
            <StarIcon />
          </Button>
          <QuantityInput ticker={ticker} value={quantity} onValueChange={onQuantityChange} />
          <Button variant="buy" size="sm" onClick={onBuy} loading={buying} loadingLabel="Buying…">
            {buyLabel}
          </Button>
        </div>
      </Td>
    </Tr>
  )
}

export default function TopStocks({ navigate }) {
  const { token, isAuthenticated, user, trade } = useAuth()
  const simDate = user?.simDate

  const [search, setSearch] = useState('')
  const [getQuantity, setQuantity] = useQuantityInputs()
  const [buyingTicker, setBuyingTicker] = useState(null)
  const [feedback, setFeedback] = useState('')

  const { data: stocks, error, loading } = useAsyncData(simDate ?? 'latest', () => getStocks(token))
  const watchlist = useWatchlist({ token, isAuthenticated, simDate })

  const visibleStocks = useMemo(
    () => searchStocks((stocks ?? []).filter((stock) => !watchlist.watchedTickers.has(stock.ticker)), search),
    [stocks, search, watchlist.watchedTickers]
  )

  const handleBuy = async (ticker) => {
    if (!isAuthenticated) return navigate('login')

    const { quantity, error: validationError } = parseTradeQuantity(getQuantity(ticker))
    if (validationError) return setFeedback(validationError)

    setBuyingTicker(ticker)
    setFeedback('')

    try {
      await trade('buy', ticker, quantity)
      setFeedback(`Bought ${quantity} ${pluralize(quantity, 'share')} of ${ticker}.`)
    } catch (requestError) {
      setFeedback(requestError.message || 'Trade failed')
    } finally {
      setBuyingTicker(null)
    }
  }

  const handleWatch = (stock) => (isAuthenticated ? watchlist.add(stock) : navigate('login'))

  return (
    <PageContainer>
      <h1 className="text-2xl font-semibold text-ink">Trending Stocks</h1>
      <p className="mt-2 text-ink-subtle">The full S&amp;P 500 roster, priced from real historical closes.</p>
      {simDate && (
        <p className="mt-1 text-sm text-ink-subtle">
          Prices below reflect your current simulated date —{' '}
          <span className="tabular-nums text-ink-muted">{formatDate(simDate)}</span>'s close.
        </p>
      )}
      {isAuthenticated && (
        <WatchlistStrip
          watchlist={watchlist.watchlist}
          pendingTicker={watchlist.pendingTicker}
          onRemove={watchlist.remove}
          getQuantity={getQuantity}
          onQuantityChange={setQuantity}
          buyingTicker={buyingTicker}
          onBuy={handleBuy}
        />
      )}
      <TextInput
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by ticker or company name..."
        aria-label="Search stocks by ticker or company name"
        containerClassName="mt-6 max-w-sm"
      />
      <AsyncStatus
        loading={loading}
        error={error || watchlist.error}
        loadingText="Loading stock data..."
        className="mt-4"
      />
      <StatusMessage className="mt-4">{feedback}</StatusMessage>
      <Table className="mt-4">
        <TableHead>
          <Th>Asset</Th>
          <Th align="right">Price</Th>
          <Th align="right">Daily Change</Th>
          <Th align="right">Trade</Th>
        </TableHead>
        <TableBody>
          {visibleStocks.map((stock) => (
            <StockRow
              key={stock.ticker}
              stock={stock}
              quantity={getQuantity(stock.ticker)}
              onQuantityChange={(value) => setQuantity(stock.ticker, value)}
              watchPending={watchlist.pendingTicker === stock.ticker}
              onWatch={() => handleWatch(stock)}
              buying={buyingTicker === stock.ticker}
              onBuy={() => handleBuy(stock.ticker)}
              buyLabel={isAuthenticated ? 'Buy' : 'Log in to buy'}
            />
          ))}
          {!loading && visibleStocks.length === 0 && (
            <TableEmptyRow colSpan={TABLE_COLUMN_COUNT}>
              {stocks?.length ? `No matches for "${search}".` : 'No stock records found.'}
            </TableEmptyRow>
          )}
        </TableBody>
      </Table>
    </PageContainer>
  )
}
