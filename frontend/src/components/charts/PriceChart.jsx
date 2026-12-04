import {
  createProjection,
  hasEnoughPoints,
  pickEvenlySpacedIndexes,
  toPolylinePoints,
} from '../../utils/chartGeometry'
import { formatPrice, formatShortDate, toneClass } from '../../utils/formatters'

const X_AXIS_LABEL_COUNT = 5

const Y_AXIS_WIDTH = 'w-16'
const Y_AXIS_OFFSET = 'ml-16'

// The SVG holds no text because preserveAspectRatio="none" would stretch it. Date labels are
// HTML placed with the same percentage projection, so they stay aligned with the line.
export default function PriceChart({ points }) {
  if (!hasEnoughPoints(points)) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-ink-subtle">
        Not enough data yet for this range.
      </div>
    )
  }

  const closes = points.map((point) => point.close)
  const projection = createProjection(closes)
  const linePoints = toPolylinePoints(closes, projection)

  const areaPoints = `0,100 ${linePoints} 100,100`

  const rising = closes[closes.length - 1] >= closes[0]

  const gradientId = `price-chart-area-${rising ? 'up' : 'down'}`

  const labelIndexes = pickEvenlySpacedIndexes(points.length, X_AXIS_LABEL_COUNT)

  return (
    <div className={toneClass(rising)}>
      <div className="flex h-56">
        <div
          className={`flex ${Y_AXIS_WIDTH} shrink-0 flex-col justify-between pr-2 text-right text-xs tabular-nums text-ink-subtle`}
        >
          <span>{formatPrice(projection.max)}</span>
          <span>{formatPrice(projection.min)}</span>
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full flex-1 border-y border-hairline" aria-hidden="true">
          <line x1="0" y1="50" x2="100" y2="50" stroke="var(--color-hairline)" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={areaPoints} fill={`url(#${gradientId})`} />
          <polyline
            points={linePoints}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className={`relative ${Y_AXIS_OFFSET} mt-2 h-4`}>
        {labelIndexes.map((index) => (
          <span
            key={index}
            className="absolute -translate-x-1/2 whitespace-nowrap text-xs text-ink-subtle"
            style={{ left: `${projection.xPct(index)}%` }}
          >
            {formatShortDate(points[index].date)}
          </span>
        ))}
      </div>
    </div>
  )
}
