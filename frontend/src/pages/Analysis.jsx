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
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-slate-50">{value}</p>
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
        <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-slate-700 bg-bg-card shadow-lg">
          {suggestions.map((stock) => (
            <button
              key={stock.ticker}
              type="button"
              onClick={() => handleSelect(stock.ticker)}
              className="block w-full px-3 py-2 text-left text-sm transition-colors hover:bg-slate-800"
            >
              <span className="font-mono font-semibold text-slate-50">{stock.ticker}</span>
              <span className="ml-2 text-slate-400">{stock.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TimeframeTabs({ selectedRange, onSelect }) {
  return (
    <div className="mt-6 flex gap-1 border-b border-bg-dark" role="tablist">
      {TIMEFRAMES.map((timeframe) => {
        const isSelected = selectedRange === timeframe.range

        return (
          <button
            key={timeframe.range}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelect(timeframe.range)}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              isSelected
                ? 'border-crypto-green text-crypto-green'
                : 'border-transparent text-slate-400 hover:text-slate-200'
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
          <h3 className="font-mono text-2xl font-bold text-slate-50">{analysis.ticker}</h3>
          <p className="text-slate-400">
            {analysis.name}
            {analysis.sector ? ` · ${analysis.sector}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl text-slate-50">{formatPrice(analysis.price)}</p>
          <p className="text-sm text-slate-500">as of {formatDate(analysis.asOf)}</p>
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
        <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          52-Week Range
        </h4>
        <div className="mt-4">
          <RangeBar
            low={analysis.fiftyTwoWeek.low}
            high={analysis.fiftyTwoWeek.high}
            price={analysis.price}
          />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat label="Day High" value={formatPrice(analysis.high)} />
        <Stat label="Day Low" value={formatPrice(analysis.low)} />
        <Stat label="Volume" value={formatLargeNumber(analysis.volume)} />
      </div>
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
      <h2 className="text-2xl font-bold text-slate-50">Deep-Dive Analysis</h2>
      <p className="mt-2 text-slate-400">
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
          <div className="mt-8 rounded-lg border border-dashed border-slate-700 p-12 text-center">
            <p className="text-slate-400">
              Search for a stock above to see its performance breakdown.
            </p>
          </div>
        )
      )}
    </PageContainer>
  )
}
