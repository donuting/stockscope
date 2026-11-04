import { formatPrice } from '../../utils/formatters'

export default function RangeBar({ low, high, price }) {
  // Floored at 1 so a flat year pins the marker to the low end instead of dividing by zero.
  const range = high - low || 1

  const positionPct = Math.min(100, Math.max(0, ((price - low) / range) * 100))

  return (
    <div>
      <div className="relative pt-5">
        <span
          className="absolute -top-0.5 -translate-x-1/2 text-[10px] font-semibold text-slate-50"
          style={{ left: `${positionPct}%` }}
        >
          Price
        </span>
        <div className="relative h-3 rounded-full bg-bg-dark">
          <div
            className="absolute inset-y-0 w-3 -translate-x-1/2 rounded-full border-2 border-bg-card bg-crypto-green"
            style={{ left: `${positionPct}%` }}
            title={`${formatPrice(price)} (${positionPct.toFixed(0)}% of 52-week range)`}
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
