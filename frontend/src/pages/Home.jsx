import { getMarketMovers, getSimulatorStats, getStocks } from '../services/stockApi'
import { formatCount, formatPrice, formatWholePrice } from '../utils/formatters'
import { MARKET_MOVERS_WINDOW_DAYS, SIM_MAX_DATE, SIM_MIN_DATE, STARTING_CASH } from '../utils/constants'
import { useAuth } from '../hooks/useAuth'
import { useAsyncData } from '../hooks/useAsyncData'
import PageContainer from '../components/layout/PageContainer'
import Sparkline from '../components/charts/Sparkline'
import Card from '../components/ui/Card'
import DeltaValue from '../components/ui/DeltaValue'
import TickerTape from '../components/ui/TickerTape'
import { AsyncStatus } from '../components/ui/StatusMessage'

const TAPE_TICKERS = new Set(['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'NFLX', 'AMD', 'JPM', 'V', 'DIS'])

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
          <span className="text-slate-300">{item.ticker}</span>
          <span className="text-slate-500">{item.price.toFixed(2)}</span>
          <DeltaValue value={item.delta} variant="arrow" />
        </>
      )}
    />
  )
}

function MoverList({ title, stocks }) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      <div className="mt-2 divide-y divide-bg-dark">
        {stocks.map((stock) => (
          <div key={stock.ticker} className="flex items-center gap-4 py-3">
            <div className="w-32 shrink-0">
              <p className="font-mono font-semibold text-slate-50">{stock.ticker}</p>
              <p className="truncate text-sm text-slate-400">{stock.name}</p>
            </div>
            <div className="w-20 shrink-0">
              <Sparkline values={stock.sparkline} delta={stock.pctChange} />
            </div>
            <div className="w-24 shrink-0 text-right">
              <p className="font-mono text-slate-50">{formatPrice(stock.price)}</p>
              <DeltaValue value={stock.pctChange} className="block font-mono text-sm" />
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
    <div className="shrink-0 rounded-lg border border-bg-dark bg-bg-dark/50 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Global Simulation Statistics
      </p>
      <div className="mt-2 flex gap-6">
        <div>
          <p className="font-mono text-lg text-crypto-green">{formatCount(stats.totalTrades)}</p>
          <p className="text-xs text-slate-500">Trades Executed</p>
        </div>
        <div>
          <p className="font-mono text-lg text-crypto-green">
            {formatCount(stats.totalDaysSimulated)}
          </p>
          <p className="text-xs text-slate-500">Total Days Simulated</p>
        </div>
      </div>
    </div>
  )
}

function MarketMovers() {
  const { token, user } = useAuth()

  const { data: movers, error, loading } = useAsyncData(user?.simDate ?? 'latest', () =>
    getMarketMovers(token)
  )

  return (
    <Card radius="xl" padding="lg" elevated className="mt-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Market Movers</h2>
          <p className="mt-1 text-sm text-slate-400">
            {user?.simDate
              ? `Showcasing the top winners and losers over the past ${MARKET_MOVERS_WINDOW_DAYS} trading days. The list updates with each new simulated day.`
              : `Over the most recent ${MARKET_MOVERS_WINDOW_DAYS} trading days in the dataset. Log in to see this centered on your own simulated date.`}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Note: The backend and database are hosted on free-tier services. Please be patient if the first request
            takes longer than expected.
          </p>
        </div>
        <SimulatorStatsPanel />
      </div>
      <AsyncStatus loading={loading} error={error} className="mt-4 text-sm" />
      {movers && !loading && !error && (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <MoverList title="Top Gainers" stocks={movers.gainers} />
          <MoverList title="Top Losers" stocks={movers.losers} />
        </div>
      )}
    </Card>
  )
}

export default function Home() {
  return (
    <>
      <HomeTicker />
      <PageContainer spacing="hero">
        <h1 className="text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          Welcome to StockScope
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-400">
          StockScope is a full-stack stock market simulator built to answer one question: what if I
          had invested differently? Using real historical market data from {SIM_MIN_DATE.slice(0, 4)} to {SIM_MAX_DATE.slice(0, 4)}, you can
          start with {formatWholePrice(STARTING_CASH)} in virtual trading capital and test your investing
          decisions against what actually happened.
        </p>
        <p className="mt-3 max-w-2xl text-slate-400">
          Explore different investing strategies without any real risk. Try to time a specific crash
          or rally, or just see how a buy-and-hold strategy would have actually played out over the
          last decade.
        </p>
        <MarketMovers />
      </PageContainer>
    </>
  )
}
