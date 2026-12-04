import { formatPrice } from '../../utils/formatters'
import Button from '../ui/Button'
import Card from '../ui/Card'
import DeltaValue from '../ui/DeltaValue'
import QuantityInput from '../ui/QuantityInput'
import StarIcon from '../ui/StarIcon'

function WatchlistCard({ stock, onRemove, removing, quantity, onQuantityChange, buying, onBuy }) {
  return (
    <Card padding="none" className="group relative w-48 shrink-0 px-4 py-3 transition-colors hover:border-hairline-strong">
      <button
        type="button"
        onClick={() => onRemove(stock.ticker)}
        disabled={removing}
        aria-label={`Remove ${stock.ticker} from watchlist`}
        className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-md text-ink-subtle opacity-0 transition-[opacity,color,background-color] hover:bg-surface-3 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 disabled:opacity-50"
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
          <path d="m3 3 6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <p className="text-sm font-semibold text-ink">{stock.ticker}</p>
      <p className="mb-3 truncate pr-5 text-xs text-ink-subtle" title={stock.name}>
        {stock.name}
      </p>
      <div className="flex items-baseline justify-between">
        <span className="text-sm tabular-nums text-ink">{formatPrice(stock.price)}</span>
        <DeltaValue value={stock.delta} className="text-xs font-medium" />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <QuantityInput ticker={stock.ticker} value={quantity} onValueChange={onQuantityChange} />
        <Button variant="buy" size="sm" onClick={onBuy} loading={buying} loadingLabel="…">
          Buy
        </Button>
      </div>
    </Card>
  )
}

export default function WatchlistStrip({ watchlist, pendingTicker, onRemove, getQuantity, onQuantityChange, buyingTicker, onBuy }) {
  return (
    <section className="mt-8">
      <div className="flex items-center gap-2">
        <StarIcon className="h-4 w-4 text-accent-text" />
        <h2 className="text-base font-semibold text-ink">Your Watchlist</h2>
      </div>
      {watchlist.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed border-hairline-strong px-4 py-3 text-sm text-ink-subtle">
          You can add your own curated list of stocks here — click{' '}
          <span className="text-accent-text">★</span> next to any stock below to add it.
        </p>
      ) : (
        <div className="mt-3 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {watchlist.map((stock) => (
            <WatchlistCard
              key={stock.ticker}
              stock={stock}
              onRemove={onRemove}
              removing={pendingTicker === stock.ticker}
              quantity={getQuantity(stock.ticker)}
              onQuantityChange={(value) => onQuantityChange(stock.ticker, value)}
              buying={buyingTicker === stock.ticker}
              onBuy={() => onBuy(stock.ticker)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
