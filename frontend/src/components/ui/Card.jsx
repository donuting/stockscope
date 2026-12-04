const PADDING_CLASSES = {
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
  none: '',
}

const RADIUS_CLASSES = {
  md: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl',
}

// Depth comes from the surface step and a hairline edge; shadow-card adds the theme's own lift.
const SURFACE_CLASSES = {
  flat: 'border-hairline bg-surface-1',
  elevated: 'border-hairline-strong bg-surface-2 shadow-card',
}

export default function Card({
  padding = 'sm',
  radius = 'lg',
  elevated = false,
  className = '',
  children,
}) {
  return (
    <div
      className={`border ${SURFACE_CLASSES[elevated ? 'elevated' : 'flat']} ${RADIUS_CLASSES[radius]} ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  )
}
