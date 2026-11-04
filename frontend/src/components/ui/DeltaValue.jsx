import { deltaArrow, deltaToneClass, formatDelta, formatDeltaMagnitude } from '../../utils/formatters'

export default function DeltaValue({ value, variant = 'plain', caption, className = '' }) {
  const tone = deltaToneClass(value)
  const isMissing = value == null

  if (variant === 'badge') {
    if (isMissing) {
      return <span className="text-sm text-slate-500">Not enough history yet for this range</span>
    }

    const tint = value >= 0 ? 'bg-crypto-green/15' : 'bg-crypto-red/15'

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold ${tint} ${tone} ${className}`}
      >
        {deltaArrow(value)} {formatDeltaMagnitude(value)}
        {caption && <span className="ml-1 font-normal opacity-80">{caption}</span>}
      </span>
    )
  }

  if (variant === 'arrow') {
    return (
      <span className={`${tone} ${className}`}>
        {!isMissing && `${deltaArrow(value)} `}
        {formatDeltaMagnitude(value)}
      </span>
    )
  }

  return <span className={`${tone} ${className}`}>{formatDelta(value)}</span>
}
