const PADDING_CLASSES = {
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
  none: '',
}

const RADIUS_CLASSES = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
}

// The same-colored border keeps edges crisp against the page's gradient background.
export default function Card({
  padding = 'sm',
  radius = 'lg',
  elevated = false,
  className = '',
  children,
}) {
  const shadow = elevated ? 'shadow-[0_20px_40px_rgba(15,23,42,0.35)]' : ''

  return (
    <div
      className={`border border-bg-card bg-bg-card ${RADIUS_CLASSES[radius]} ${PADDING_CLASSES[padding]} ${shadow} ${className}`}
    >
      {children}
    </div>
  )
}
