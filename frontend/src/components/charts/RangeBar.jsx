import { formatPrice } from '../../utils/formatters'

export default function RangeBar({ low, high, price }) {
  // Floored at 1 so a flat year pins the marker to the low end instead of dividing by zero.
  const range = high - low || 1

  const positionPct = Math.min(100, Math.max(0, ((price - low) / range) * 100))

  return (
    <div>
      <div className="relative pt-5">
        <span
          className="absolute -top-0.5 -translate-x-1/2 text-[11px] font-medium text-ink-muted"
          style={{ left: `${positionPct}%` }}
        >
          Price
        </span>
        <div className="relative h-1.5 rounded-full bg-surface-3">
          <div
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-2 bg-ink"
            style={{ left: `${positionPct}%` }}
            title={`${formatPrice(price)} (${positionPct.toFixed(0)}% of 52-week range)`}
          />
        </div>
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <div>
          <p className="text-xs text-ink-subtle">52W Low</p>
          <p className="mt-0.5 tabular-nums text-ink">{formatPrice(low)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-subtle">52W High</p>
          <p className="mt-0.5 tabular-nums text-ink">{formatPrice(high)}</p>
        </div>
      </div>
    </div>
  )
}
