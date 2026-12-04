import { useMemo, useState } from 'react'
import { getStockAnalysis, getStockHistory, getStocks } from '../services/stockApi'
import { formatDate, formatLargeNumber, formatPrice } from '../utils/formatters'
import { TICKER_SUGGESTION_LIMIT } from '../utils/constants'
import { searchStocks } from '../utils/stockSearch'
import { useAuth } from '../hooks/useAuth'
import { useAsyncData } from '../hooks/useAsyncData'
import PageContainer from '../components/layout/PageContainer'
import PriceChart from '../components/charts/PriceChart'
import RangeBar from '../components/charts/RangeBar'
import Card from '../components/ui/Card'
import DeltaValue from '../components/ui/DeltaValue'
import TextInput from '../components/ui/TextInput'
import { AsyncStatus } from '../components/ui/StatusMessage'

const TIMEFRAMES = [
  { range: '1W', returnKey: 'oneWeek' },
  { range: '1M', returnKey: 'oneMonth' },
  { range: '6M', returnKey: 'sixMonths' },
  { range: 'YTD', returnKey: 'ytd' },
  { range: '1Y', returnKey: 'oneYear' },
]

const DEFAULT_TIMEFRAME = TIMEFRAMES[0]

function Stat({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-ink-subtle">{label}</dt>
      <dd className="mt-1 tabular-nums text-ink">{value}</dd>
    </div>
  )
}

function TickerSearch({ onSelect }) {
  const [search, setSearch] = useState('')

  // The guest snapshot's names and tickers: the roster is the same on every date.
  const { data: roster } = useAsyncData('ticker-roster', () => getStocks())

  const suggestions = useMemo(
    () => (search.trim() && roster ? searchStocks(roster, search).slice(0, TICKER_SUGGESTION_LIMIT) : []),
    [roster, search]
  )

  const handleSelect = (ticker) => {
    onSelect(ticker)
    setSearch('')
  }

  return (
    <div className="relative mt-4 max-w-sm">
      <TextInput
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && suggestions[0] && handleSelect(suggestions[0].ticker)}
        placeholder="Search by ticker or company name..."
        aria-label="Search for a stock to analyze"
      />
      {suggestions.length > 0 && (
        <div className="absolute z-10 mt-1.5 w-full overflow-hidden rounded-lg border border-hairline-strong bg-surface-2 py-1 shadow-popover">
          {suggestions.map((stock) => (
            <button
              key={stock.ticker}
              type="button"
              onClick={() => handleSelect(stock.ticker)}
              className="block w-full px-3 py-2 text-left text-sm transition-colors hover:bg-surface-3 focus-visible:-outline-offset-2"
            >
              <span className="font-semibold text-ink">{stock.ticker}</span>
              <span className="ml-2 text-ink-subtle">{stock.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TimeframeTabs({ selectedRange, onSelect }) {
  return (
    <div className="mt-6 flex gap-1 border-b border-hairline" role="tablist">
      {TIMEFRAMES.map((timeframe) => {
        const isSelected = selectedRange === timeframe.range

        return (
          <button
            key={timeframe.range}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelect(timeframe.range)}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium tabular-nums transition-colors ${
              isSelected
                ? 'border-accent text-ink'
                : 'border-transparent text-ink-subtle hover:text-ink'
            }`}
          >
            {timeframe.range}
          </button>
        )
      })}
    </div>
  )
}

function AnalysisPanel({ analysis, history, selectedRange, onSelectRange }) {
  const activeTimeframe =
    TIMEFRAMES.find((timeframe) => timeframe.range === selectedRange) ?? DEFAULT_TIMEFRAME

  return (
    <Card radius="xl" padding="lg" className="mt-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-ink">{analysis.ticker}</h2>
          <p className="mt-0.5 text-sm text-ink-subtle">
            {analysis.name}
            {analysis.sector ? ` · ${analysis.sector}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums tracking-tight text-ink">{formatPrice(analysis.price)}</p>
          <p className="mt-0.5 text-xs text-ink-subtle">as of {formatDate(analysis.asOf)}</p>
        </div>
      </div>
      <div className="mt-3">
        <DeltaValue
          value={analysis.returns?.[activeTimeframe.returnKey]}
          variant="badge"
          caption={activeTimeframe.range}
        />
      </div>
      <TimeframeTabs selectedRange={selectedRange} onSelect={onSelectRange} />
      <div className="mt-4">
        <PriceChart points={history?.points} />
      </div>
      <div className="mt-8">
        <h3 className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
          52-Week Range
        </h3>
        <div className="mt-4">
          <RangeBar
            low={analysis.fiftyTwoWeek.low}
            high={analysis.fiftyTwoWeek.high}
            price={analysis.price}
          />
        </div>
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-hairline pt-6 sm:grid-cols-3">
        <Stat label="Day High" value={formatPrice(analysis.high)} />
        <Stat label="Day Low" value={formatPrice(analysis.low)} />
        <Stat label="Volume" value={formatLargeNumber(analysis.volume)} />
      </dl>
    </Card>
  )
}

export default function Analysis() {
  const { token, user } = useAuth()
  const [selectedTicker, setSelectedTicker] = useState(null)
  const [selectedRange, setSelectedRange] = useState(DEFAULT_TIMEFRAME.range)

  // Fetched apart, so switching range reloads only the chart and the stats stay on screen.
  const tickerKey = selectedTicker && `${selectedTicker}|${user?.simDate ?? 'latest'}`
  const analysis = useAsyncData(tickerKey, () => getStockAnalysis(selectedTicker, token))
  const history = useAsyncData(tickerKey && `${tickerKey}|${selectedRange}`, () =>
    getStockHistory(selectedTicker, selectedRange, token)
  )

  const error = analysis.error || history.error
  // Each hook keeps its last result while the next loads, so wait until both describe this ticker.
  const showPanel = !analysis.loading && analysis.data && history.data?.ticker === analysis.data.ticker
  const loading = Boolean(selectedTicker) && !showPanel && !error

  return (
    <PageContainer>
      <h1 className="text-2xl font-semibold text-ink">Deep-Dive Analysis</h1>
      <p className="mt-2 text-ink-subtle">
        Search a ticker to see its performance leading up to{' '}
        {user?.simDate ? 'your simulated date' : 'the latest available date'}.
      </p>
      <TickerSearch onSelect={setSelectedTicker} />
      <AsyncStatus loading={loading} error={error} className="mt-6" />
      {showPanel ? (
        <AnalysisPanel
          analysis={analysis.data}
          history={history.data}
          selectedRange={selectedRange}
          onSelectRange={setSelectedRange}
        />
      ) : (
        !loading &&
        !error && (
          <div className="mt-8 rounded-xl border border-dashed border-hairline-strong px-6 py-16 text-center">
            <p className="text-sm text-ink-subtle">
              Search for a stock above to see its performance breakdown.
            </p>
          </div>
        )
      )}
    </PageContainer>
  )
}
