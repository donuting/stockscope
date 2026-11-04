const VARIANT_CLASSES = {
  primary: 'bg-crypto-green font-semibold text-bg-dark hover:opacity-90',
  secondary: 'border border-slate-600 text-slate-300 hover:border-crypto-red hover:text-crypto-red',
  buy: 'border border-crypto-green text-crypto-green hover:bg-crypto-green hover:text-bg-dark',
  sell: 'border border-crypto-red text-crypto-red hover:bg-crypto-red hover:text-slate-50',
  danger: 'border border-crypto-red font-semibold text-crypto-red hover:bg-crypto-red hover:text-slate-50',
}

const SIZE_CLASSES = {
  sm: 'px-3 py-1 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'w-full px-4 py-2',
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
      className={`whitespace-nowrap rounded-md transition-colors disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...buttonProps}
    >
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  )
}
