import { createProjection, hasEnoughPoints, toPolylinePoints } from '../../utils/chartGeometry'
import { deltaToneClass } from '../../utils/formatters'

export default function Sparkline({ values, delta }) {
  if (!hasEnoughPoints(values)) return <div className="h-10 w-24" />

  const projection = createProjection(values)

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={`h-10 w-24 ${deltaToneClass(delta)}`}
      aria-hidden="true"
    >
      <polyline
        points={toPolylinePoints(values, projection)}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        // Keeps an even line weight despite the viewBox stretching.
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
