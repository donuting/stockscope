import { getMarketMovers, getSimulatorStats, getStocks } from '../services/stockApi'
import { formatCount, formatPrice, formatWholePrice } from '../utils/formatters'
import { MARKET_MOVERS_WINDOW_DAYS, SIM_MAX_DATE, SIM_MIN_DATE, STARTING_CASH } from '../utils/constants'
import { useAuth } from '../hooks/useAuth'
import { useAsyncData } from '../hooks/useAsyncData'
import PageContainer from '../components/layout/PageContainer'
import Sparkline from '../components/charts/Sparkline'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import DeltaValue from '../components/ui/DeltaValue'
import TickerTape from '../components/ui/TickerTape'
import { AsyncStatus } from '../components/ui/StatusMessage'

const TAPE_TICKERS = new Set(['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'NFLX', 'AMD', 'JPM', 'V', 'DIS'])
const FIRST_YEAR = SIM_MIN_DATE.slice(0, 4)
const LAST_YEAR = SIM_MAX_DATE.slice(0, 4)

/** Real closes for a few familiar names, on the same date as the rest of the page. */
function HomeTicker() {
  const { token, user } = useAuth()
  const { data: stocks } = useAsyncData(`tape|${user?.simDate ?? 'latest'}`, () => getStocks(token))

  return (
    <TickerTape
      items={(stocks ?? []).filter((stock) => TAPE_TICKERS.has(stock.ticker) && stock.price != null)}
      getKey={(item) => item.ticker}
      renderItem={(item) => (
        <>
          <span className="font-medium text-ink-muted">{item.ticker}</span>
          <span className="text-ink-subtle">{item.price.toFixed(2)}</span>
          <DeltaValue value={item.delta} variant="arrow" />
        </>
      )}
    />
  )
}

function Hero({ navigate, onStartTour }) {
  const { isAuthenticated } = useAuth()

  return (
    <div className="max-w-2xl">
      <p className="-ml-1 inline-block rounded px-1 text-[13px] font-medium tracking-wide bg-highlight text-on-highlight">
        S&amp;P 500 · {FIRST_YEAR}–{LAST_YEAR} · Simulated trading
      </p>
      <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[56px]">
        Replay the market, one real day at a time.
      </h1>
      <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-ink-subtle">
        Start with {formatWholePrice(STARTING_CASH)} on any date from {FIRST_YEAR} to {LAST_YEAR} and
        trade against real S&amp;P 500 closes.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button size="md" onClick={() => navigate(isAuthenticated ? 'portfolio' : 'login')}>
          Start trading
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Button>
        <Button variant="secondary" size="md" onClick={onStartTour}>
          Take the tour
        </Button>
      </div>
    </div>
  )
}

function MoverList({ title, stocks }) {
  return (
    <div>
      <h3 className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">{title}</h3>
      <div className="mt-2 divide-y divide-hairline">
        {stocks.map((stock) => (
          <div key={stock.ticker} className="grid grid-cols-[minmax(0,1fr)_5rem_6rem] items-center gap-4 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{stock.ticker}</p>
              <p className="truncate text-xs text-ink-subtle">{stock.name}</p>
            </div>
            <Sparkline values={stock.sparkline} delta={stock.pctChange} />
            <div className="text-right">
              <p className="text-sm tabular-nums text-ink">{formatPrice(stock.price)}</p>
              <DeltaValue value={stock.pctChange} className="block text-xs" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SimulatorStatsPanel() {
  const { data: stats } = useAsyncData('simulator-stats', getSimulatorStats)

  if (!stats) return null

  return (
    <section aria-label="Global simulation statistics" className="flex gap-8 border-l border-hairline pl-6">
      <div>
        <p className="text-2xl font-semibold tabular-nums tracking-tight text-ink">{formatCount(stats.totalTrades)}</p>
        <p className="mt-1 text-xs text-ink-subtle">Trades executed</p>
      </div>
      <div>
        <p className="text-2xl font-semibold tabular-nums tracking-tight text-ink">
          {formatCount(stats.totalDaysSimulated)}
        </p>
        <p className="mt-1 text-xs text-ink-subtle">Days simulated</p>
      </div>
    </section>
  )
}

function MarketMovers() {
  const { token, user } = useAuth()

  const { data: movers, error, loading } = useAsyncData(user?.simDate ?? 'latest', () =>
    getMarketMovers(token)
  )

  return (
    <Card radius="xl" padding="lg" elevated className="mt-14">
      <div>
        <h2 className="text-lg font-semibold text-ink">Market Movers</h2>
        <p className="mt-1 text-sm text-ink-subtle">
          {user?.simDate
            ? `Biggest winners and losers over the past ${MARKET_MOVERS_WINDOW_DAYS} trading days. Updates with each simulated day.`
            : `Over the most recent ${MARKET_MOVERS_WINDOW_DAYS} trading days in the dataset. Log in to center it on your own date.`}
        </p>
      </div>
      <AsyncStatus loading={loading} error={error} className="mt-4 text-sm" />
      {movers && !loading && !error && (
        <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
          <MoverList title="Top Gainers" stocks={movers.gainers} />
          <MoverList title="Top Losers" stocks={movers.losers} />
        </div>
      )}
    </Card>
  )
}

export default function Home({ navigate, onStartTour }) {
  return (
    <>
      <HomeTicker />
      <PageContainer spacing="hero">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <Hero navigate={navigate} onStartTour={onStartTour} />
          <SimulatorStatsPanel />
        </div>
        <MarketMovers />
      </PageContainer>
    </>
  )
}
