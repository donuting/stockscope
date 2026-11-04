import { formatPrice } from '../../utils/formatters'
import Card from '../ui/Card'
import DeltaValue from '../ui/DeltaValue'

function WatchlistCard({ stock, onRemove, removing }) {
  return (
    <Card padding="none" className="group relative w-44 shrink-0 px-4 py-3">
      <button
        type="button"
        onClick={() => onRemove(stock.ticker)}
        disabled={removing}
        aria-label={`Remove ${stock.ticker} from watchlist`}
        className="absolute right-2 top-2 text-slate-500 opacity-0 transition-opacity hover:text-crypto-red focus:opacity-100 group-hover:opacity-100 disabled:opacity-50"
      >
        ✕
      </button>
      <p className="font-mono text-sm font-bold text-slate-50">{stock.ticker}</p>
      <p className="mb-2 truncate text-xs text-slate-400" title={stock.name}>
        {stock.name}
      </p>
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-sm text-slate-50">{formatPrice(stock.price)}</span>
        <DeltaValue value={stock.delta} className="font-mono text-xs font-medium" />
      </div>
    </Card>
  )
}

export default function WatchlistStrip({ watchlist, pendingTicker, onRemove }) {
  return (
    <section className="mb-8">
      <div className="flex items-center gap-2">
        <span className="text-crypto-green" aria-hidden="true">
          ★
        </span>
        <h2 className="text-xl font-bold text-slate-50">Your Watchlist</h2>
      </div>
      {watchlist.length === 0 ? (
        <p className="mt-2 text-sm text-slate-400">
          You can add your own curated list of stocks here — click{' '}
          <span className="text-crypto-green">★ Watch</span> next to any stock below to add it.
        </p>
      ) : (
        <div className="mt-3 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {watchlist.map((stock) => (
            <WatchlistCard
              key={stock.ticker}
              stock={stock}
              onRemove={onRemove}
              removing={pendingTicker === stock.ticker}
            />
          ))}
        </div>
      )}
    </section>
  )
}
