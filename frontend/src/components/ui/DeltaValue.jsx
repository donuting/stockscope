import { deltaArrow, deltaToneClass, formatDelta, formatDeltaMagnitude } from '../../utils/formatters'

export default function DeltaValue({ value, variant = 'plain', caption, className = '' }) {
  const tone = deltaToneClass(value)
  const isMissing = value == null

  if (variant === 'badge') {
    if (isMissing) {
      return <span className="text-sm text-ink-subtle">Not enough history yet for this range</span>
    }

    const tint = value >= 0 ? 'bg-gain/12' : 'bg-loss/12'

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-medium tabular-nums ${tint} ${tone} ${className}`}
      >
        {deltaArrow(value)} {formatDeltaMagnitude(value)}
        {caption && <span className="ml-1 font-normal text-ink-subtle">{caption}</span>}
      </span>
    )
  }

  if (variant === 'arrow') {
    return (
      <span className={`tabular-nums ${tone} ${className}`}>
        {!isMissing && `${deltaArrow(value)} `}
        {formatDeltaMagnitude(value)}
      </span>
    )
  }

  return <span className={`tabular-nums ${tone} ${className}`}>{formatDelta(value)}</span>
}
