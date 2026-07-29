import { useEffect, useState } from 'react'
import { getMarketMovers, getSimulatorStats } from '../services/stockApi'
import { formatPrice } from '../utils/formatters'
import { useAuth } from '../context/AuthContext'

const TICKER_ITEMS = [
  { ticker: 'AAPL', price: 182.52, delta: 1.45 },
  { ticker: 'NVDA', price: 875.12, delta: 4.21 },
  { ticker: 'TSLA', price: 171.05, delta: -2.18 },
  { ticker: 'MSFT', price: 420.55, delta: -0.12 },
  { ticker: 'AMZN', price: 178.32, delta: 0.86 },
  { ticker: 'GOOGL', price: 164.9, delta: 0.53 },
  { ticker: 'META', price: 485.2, delta: 1.12 },
  { ticker: 'NFLX', price: 612.78, delta: -0.64 },
  { ticker: 'AMD', price: 178.44, delta: 2.05 },
  { ticker: 'JPM', price: 198.32, delta: 0.41 },
  { ticker: 'V', price: 275.6, delta: -0.18 },
  { ticker: 'DIS', price: 112.85, delta: 0.77 },
]

// How many times the base list repeats to form ONE "copy" for the loop.
// The -50% scroll trick only looks seamless if a single copy is always
// wider than the viewport — with just 6 short items, that broke on wide
// screens (visible empty gap before it looped back). Repeating the base
// list first, then doubling that, guarantees each half comfortably
// exceeds any realistic screen width. Set so REPEAT_COUNT * items.length
// stays ~36 — matches the 180s duration below, tuned for that width.
const REPEAT_COUNT = 3

function TickerTape() {
  const oneCopy = Array.from({ length: REPEAT_COUNT }, () => TICKER_ITEMS).flat()
  const loopItems = [...oneCopy, ...oneCopy]

  return (
    <div className="overflow-hidden border-y border-bg-card py-3">
      {/* Duration scales with REPEAT_COUNT to keep px/sec constant — if
      REPEAT_COUNT changes, this needs to change proportionally too. */}
      <div className="flex w-max animate-[ticker-scroll_180s_linear_infinite] gap-10 motion-reduce:animate-none">
        {loopItems.map((item, index) => (
          <span
            key={`${item.ticker}-${index}`}
            className="flex items-center gap-2 whitespace-nowrap font-mono text-sm"
          >
            <span className="text-slate-300">{item.ticker}</span>
            <span className="text-slate-500">{item.price.toFixed(2)}</span>
            <span className={item.delta >= 0 ? 'text-crypto-green' : 'text-crypto-red'}>
              {item.delta >= 0 ? '▲' : '▼'} {Math.abs(item.delta).toFixed(2)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

// Minimal dependency-free sparkline — just a normalized SVG polyline.
function Sparkline({ values, positive }) {
  if (!values || values.length < 2) {
    return <div className="h-10 w-24" />
  }

  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1

  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100
      const y = 100 - ((value - min) / range) * 100
      return `${x},${y}`
    })
    .join(' ')

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-10 w-24">
      <polyline
        points={points}
        fill="none"
        stroke={positive ? '#10b981' : '#ef4444'}
        strokeWidth="3"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

// Purely presentational now — MarketMovers fetches once and hands each
// list its half of the response, instead of each list fetching
// independently (which was doing the same expensive DB scan twice).
function MoverList({ title, stocks }) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">{title}</h3>

      <div className="mt-2 divide-y divide-bg-dark">
        {stocks.map((stock) => {
          const positive = stock.pctChange >= 0

          return (
            <div key={stock.ticker} className="flex items-center gap-4 py-3">
              <div className="w-32 shrink-0">
                <p className="font-mono font-semibold text-slate-50">{stock.ticker}</p>
                <p className="truncate text-sm text-slate-400">{stock.name}</p>
              </div>

              <div className="w-20 shrink-0">
                <Sparkline values={stock.sparkline} positive={positive} />
              </div>

              <div className="w-24 shrink-0 text-right">
                <p className="font-mono text-slate-50">{formatPrice(stock.price)}</p>
                <p className={`font-mono text-sm ${positive ? 'text-crypto-green' : 'text-crypto-red'}`}>
                  {positive ? '+' : ''}
                  {stock.pctChange.toFixed(2)}%
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SimulatorStatsPanel() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    let isMounted = true

    getSimulatorStats()
      .then((data) => {
        if (isMounted) {
          setStats(data)
        }
      })
      .catch(() => {
        // Non-critical decorative panel — fail silently rather than
        // showing an error box for a stat nobody's relying on.
      })

    return () => {
      isMounted = false
    }
  }, [])

  if (!stats) {
    return null
  }

  return (
    <div className="shrink-0 rounded-lg border border-bg-dark bg-bg-dark/50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Simulation Statistics</p>
      <div className="mt-2 flex gap-6">
        <div>
          <p className="font-mono text-lg text-crypto-green">{stats.totalTrades.toLocaleString()}</p>
          <p className="text-xs text-slate-500">Trades Executed</p>
        </div>
        <div>
          <p className="font-mono text-lg text-crypto-green">{stats.totalDaysSimulated.toLocaleString()}</p>
          <p className="text-xs text-slate-500">Days Simulated</p>
        </div>
      </div>
    </div>
  )
}

function MarketMovers() {
  const { user } = useAuth()
  const [movers, setMovers] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let isMounted = true
    setLoading(true)

    getMarketMovers(user?.simDate, 5)
      .then((data) => {
        if (isMounted) {
          setMovers(data)
        }
      })
      .catch((requestError) => {
        if (isMounted) {
          setError(requestError.message || 'Failed to load market movers')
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.simDate])

  return (
    <div className="mt-10 rounded-xl border border-bg-card bg-bg-card p-6 shadow-[0_20px_40px_rgba(15,23,42,0.35)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Market Movers</h2>
          <p className="mt-1 text-sm text-slate-400">
            {user?.simDate
              ? "Showcasing the top winners and losers over the past 30 trading days up to your simulated date. The list moves with you as you advance."
              : 'Over the most recent 30 trading days in the dataset. Log in to see this centered on your own simulated date.'}
          </p>
        </div>

        <SimulatorStatsPanel />
      </div>

      {loading && <p className="mt-4 text-sm text-slate-400">Loading...</p>}
      {!loading && error && <p className="mt-4 text-sm text-crypto-red">{error}</p>}

      {!loading && !error && movers && (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <MoverList title="Top Gainers" stocks={movers.gainers} />
          <MoverList title="Top Losers" stocks={movers.losers} />
        </div>
      )}
    </div>
  )
}

export default function Home() {
  return (
    <>
      <TickerTape />

      <main className="mx-auto max-w-[1200px] px-8 py-16">
        <h1 className="text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          Welcome to StockScope
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-400">
            StockSimulator is a full-stack stock market simulator built to answer one question: "What if I had invested differently?". Using real historical market data from 2015 to 2025, you can start with $100,000 in virtual trading capital and test your investing decisions against what actually happened.
        </p>
        <p className="mt-3 max-w-2xl text-slate-400">
          Explore different investing strategies without any real risk. Try to time a specific
          crash or rally, or just see how a buy-and-hold strategy would've actually played out over the last decade!
        </p>

        <MarketMovers />
      </main>
    </>
  )
}