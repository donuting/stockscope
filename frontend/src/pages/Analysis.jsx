import { useEffect, useMemo, useState } from 'react'
import { getStocks, getStockAnalysis, getStockHistory } from '../services/stockApi'
import { formatPrice, formatDate, formatShortDate, formatLargeNumber } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'
import PageContainer from '../components/layout/PageContainer'

// No 1-day option — this dataset is daily bars only (no intraday), so a
// "1 day" chart would just be a flat 2-point line, not a real chart.
const TIMEFRAMES = [
  { range: '1W', returnKey: 'oneWeek', label: '1W' },
  { range: '1M', returnKey: 'oneMonth', label: '1M' },
  { range: '6M', returnKey: 'sixMonths', label: '6M' },
  { range: 'YTD', returnKey: 'ytd', label: 'YTD' },
  { range: '1Y', returnKey: 'oneYear', label: '1Y' },
]

function ChangeBadge({ value, caption }) {
  const hasValue = value !== null && value !== undefined

  if (!hasValue) {
    return <span className="text-sm text-slate-500">Not enough history yet for this range</span>
  }

  const positive = value >= 0

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${
        positive ? 'bg-crypto-green/15 text-crypto-green' : 'bg-crypto-red/15 text-crypto-red'
      }`}
    >
      {positive ? '▲' : '▼'} {Math.abs(value).toFixed(2)}%
      {caption && <span className="ml-1 font-normal opacity-80">{caption}</span>}
    </span>
  )
}

function PriceChart({ points }) {
  if (!points || points.length < 2) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Not enough data yet for this range.
      </div>
    )
  }

  const closes = points.map((point) => point.close)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const range = max - min || 1

  // Percentages drive both the SVG polyline AND the HTML label
  // positions below, so the two stay aligned without ever mixing SVG
  // viewBox coordinates with real pixel/text coordinates.
  const xPct = (index) => (index / (points.length - 1)) * 100
  const yPct = (close) => 100 - ((close - min) / range) * 100

  const linePoints = points.map((point, index) => `${xPct(index)},${yPct(point.close)}`).join(' ')
  const areaPoints = `0,100 ${linePoints} 100,100`

  const positive = points[points.length - 1].close >= points[0].close
  const color = positive ? '#10b981' : '#ef4444'
  const gradientId = `chart-area-${positive ? 'up' : 'down'}`

  const labelCount = Math.min(5, points.length)
  const labelIndexes = Array.from({ length: labelCount }, (_, i) =>
    Math.round((i / (labelCount - 1)) * (points.length - 1))
  )

  return (
    <div>
      <div className="flex h-56">
        <div className="flex w-16 shrink-0 flex-col justify-between pr-2 text-right text-xs text-slate-500">
          <span>{formatPrice(max)}</span>
          <span>{formatPrice(min)}</span>
        </div>

        {/* SVG holds only the line/fill — no text, so preserveAspectRatio="none"
        (needed to stretch the line across the full width) never touches a glyph. */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full flex-1">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.25" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={areaPoints} fill={`url(#${gradientId})`} />
          <polyline
            points={linePoints}
            fill="none"
            stroke={color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>

      <div className="relative ml-16 mt-2 h-4">
        {labelIndexes.map((index) => (
          <span
            key={index}
            className="absolute -translate-x-1/2 whitespace-nowrap text-xs text-slate-500"
            style={{ left: `${xPct(index)}%` }}
          >
            {formatShortDate(points[index].date)}
          </span>
        ))}
      </div>
    </div>
  )
}

function RangeBar({ low, high, price }) {
  const range = high - low || 1
  const pct = Math.min(100, Math.max(0, ((price - low) / range) * 100))

  return (
    <div>
      <div className="relative pt-5">
        {/* Label sits directly above the marker, not floating independently */}
        <span
          className="absolute -top-0.5 -translate-x-1/2 text-[10px] font-semibold text-slate-50"
          style={{ left: `${pct}%` }}
        >
          Price
        </span>

        <div className="relative h-3 rounded-full bg-bg-dark">
          {/* inset-y-0 locks the marker's height to the track's own
          height exactly, so it's guaranteed to sit on the track instead
          of relying on separate centering math that can drift. */}
          <div
            className="absolute inset-y-0 w-3 -translate-x-1/2 rounded-full border-2 border-bg-card bg-crypto-green"
            style={{ left: `${pct}%` }}
            title={`${formatPrice(price)} (${pct.toFixed(0)}% of 52-week range)`}
          />
        </div>
      </div>

      <div className="mt-2 flex justify-between text-sm">
        <div>
          <p className="text-slate-500">52W Low</p>
          <p className="font-mono text-slate-50">{formatPrice(low)}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-500">52W High</p>
          <p className="font-mono text-slate-50">{formatPrice(high)}</p>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-mono text-slate-50">{value}</p>
    </div>
  )
}

export default function Analysis() {
  const { user } = useAuth()
  const [roster, setRoster] = useState([])
  const [search, setSearch] = useState('')
  const [selectedTicker, setSelectedTicker] = useState(null)
  const [selectedRange, setSelectedRange] = useState('1W')
  const [analysis, setAnalysis] = useState(null)
  const [history, setHistory] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true

    getStocks()
      .then((data) => {
        if (isMounted) {
          setRoster(data)
        }
      })
      .catch(() => {
        // Search just won't offer suggestions — not worth an error banner
      })

    return () => {
      isMounted = false
    }
  }, [])

  const suggestions = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) {
      return []
    }

    return roster
      .filter(
        (stock) =>
          stock.ticker.toLowerCase().includes(query) || (stock.name || '').toLowerCase().includes(query)
      )
      .slice(0, 8)
  }, [roster, search])

  const handleSelectTicker = (ticker) => {
    setSelectedTicker(ticker)
    setSearch('')
  }

  // Reloads analysis + chart whenever the ticker, the selected range, or
  // the user's simDate changes (Next Day / reset shouldn't leave a
  // selected stock showing stale numbers).
  useEffect(() => {
    if (!selectedTicker) {
      return
    }

    let isMounted = true
    setLoading(true)
    setError('')

    Promise.all([
      getStockAnalysis(selectedTicker, user?.simDate),
      getStockHistory(selectedTicker, selectedRange, user?.simDate),
    ])
      .then(([analysisData, historyData]) => {
        if (isMounted) {
          setAnalysis(analysisData)
          setHistory(historyData)
        }
      })
      .catch((requestError) => {
        if (isMounted) {
          setError(requestError.message || 'Failed to load analysis')
          setAnalysis(null)
          setHistory(null)
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [selectedTicker, selectedRange, user?.simDate])

  const activeTimeframe = TIMEFRAMES.find((timeframe) => timeframe.range === selectedRange)
  const activeChangeValue = analysis?.returns?.[activeTimeframe.returnKey]

  return (
    <PageContainer>
      <h2 className="text-2xl font-bold text-slate-50">Deep-Dive Analysis</h2>
      <p className="mt-2 text-slate-400">
        Search a ticker to see its performance leading up to{' '}
        {user?.simDate ? 'your simulated date' : 'the latest available date'}.
      </p>

      <div className="relative mt-4 max-w-sm">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by ticker or company name..."
          className="w-full rounded-md border border-slate-700 bg-bg-dark px-3 py-2 text-slate-50 focus:border-crypto-green focus:outline-none"
        />
        {suggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-slate-700 bg-bg-card shadow-lg">
            {suggestions.map((stock) => (
              <button
                key={stock.ticker}
                type="button"
                onClick={() => handleSelectTicker(stock.ticker)}
                className="block w-full px-3 py-2 text-left text-sm transition-colors hover:bg-slate-800"
              >
                <span className="font-mono font-semibold text-slate-50">{stock.ticker}</span>
                <span className="ml-2 text-slate-400">{stock.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && <p className="mt-6 text-slate-400">Loading...</p>}
      {!loading && error && <p className="mt-6 text-crypto-red">{error}</p>}

      {!loading && !error && analysis && (
        <div className="mt-8 rounded-xl border border-bg-card bg-bg-card p-6">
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
            <ChangeBadge value={activeChangeValue} caption={activeTimeframe.label} />
          </div>

          <div className="mt-6 flex gap-1 border-b border-bg-dark">
            {TIMEFRAMES.map((timeframe) => (
              <button
                key={timeframe.range}
                type="button"
                onClick={() => setSelectedRange(timeframe.range)}
                className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                  selectedRange === timeframe.range
                    ? 'border-crypto-green text-crypto-green'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {timeframe.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <PriceChart points={history?.points} />
          </div>

          <div className="mt-8">
            <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">52-Week Range</h4>
            <div className="mt-4">
              <RangeBar low={analysis.fiftyTwoWeek.low} high={analysis.fiftyTwoWeek.high} price={analysis.price} />
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Stat label="Day High" value={formatPrice(analysis.high)} />
            <Stat label="Day Low" value={formatPrice(analysis.low)} />
            <Stat label="Volume" value={formatLargeNumber(analysis.volume)} />
          </div>
        </div>
      )}

      {!loading && !error && !analysis && (
        <div className="mt-8 rounded-lg border border-dashed border-slate-700 p-12 text-center">
          <p className="text-slate-400">Search for a stock above to see its performance breakdown.</p>
        </div>
      )}
    </PageContainer>
  )
}