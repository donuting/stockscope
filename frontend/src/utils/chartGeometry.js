export const MIN_CHART_POINTS = 2

export const hasEnoughPoints = (values) =>
  Array.isArray(values) && values.length >= MIN_CHART_POINTS

/**
 * Maps a series into 0-100 percentage space, which suits a stretched viewBox and also
 * positions HTML labels. y is inverted because SVG's axis grows down. A flat series
 * floors its range at 1 to avoid dividing by zero, drawing a horizontal line.
 */
export function createProjection(values) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const lastIndex = values.length - 1

  return {
    min,
    max,
    xPct: (index) => (index / lastIndex) * 100,
    yPct: (value) => 100 - ((value - min) / range) * 100,
  }
}

export const toPolylinePoints = (values, { xPct, yPct }) =>
  values.map((value, index) => `${xPct(index)},${yPct(value)}`).join(' ')

/** Indexes for labelling a few dates along an axis, never more than there are points. */
export function pickEvenlySpacedIndexes(length, desiredCount) {
  const count = Math.min(desiredCount, length)

  if (count <= 1) return [0]

  return Array.from({ length: count }, (_, step) =>
    Math.round((step / (count - 1)) * (length - 1))
  )
}
