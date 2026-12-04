// Buy and sell are actions, not price moves, so they use the accent and neutral tones rather
// than gain and loss.
const VARIANT_CLASSES = {
  primary: 'bg-accent font-medium text-on-accent hover:bg-accent-hover',
  secondary: 'border border-hairline-strong bg-surface-2 text-ink-muted hover:border-ink-subtle/60 hover:text-ink',
  ghost: 'text-ink-subtle hover:bg-surface-2 hover:text-ink',
  buy: 'border border-accent/60 bg-accent/10 font-medium text-accent-text hover:bg-accent hover:text-on-accent',
  sell: 'border border-hairline-strong bg-surface-2 font-medium text-ink-muted hover:border-ink-subtle/60 hover:text-ink',
  danger: 'border border-danger/60 font-medium text-danger hover:bg-danger/10',
}

const SIZE_CLASSES = {
  xs: 'h-7 px-2 text-xs',
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-10 w-full px-4 text-sm',
  icon: 'h-8 w-8',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  disabled = false,
  className = '',
  children,
  ...buttonProps
}) {
  return (
    <button
      // Explicit, because a bare <button> inside a <form> defaults to submit.
      type="button"
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap [&_svg]:shrink-0 rounded-md transition-[color,background-color,border-color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...buttonProps}
    >
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  )
}
