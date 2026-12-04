const BASE_CLASSES =
  'rounded-md border border-hairline-strong bg-surface-1 text-ink placeholder:text-ink-subtle transition-colors hover:border-ink-subtle/50 focus:border-accent focus-visible:outline-offset-0 focus-visible:outline-accent/50'
const SIZE_CLASSES = { sm: 'h-8 px-2 text-[13px]', md: 'h-9 px-3 text-sm' }

// Width is a prop because a `w-16` in className can't reliably beat a built-in `w-full`:
// Tailwind resolves conflicts by stylesheet order. Without `label`, pass `aria-label`.
export default function TextInput({
  id,
  label,
  hint,
  type = 'text',
  size = 'md',
  fullWidth = true,
  className = '',
  containerClassName = '',
  ...inputProps
}) {
  const field = (
    <input
      id={id}
      type={type}
      className={`${BASE_CLASSES} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...inputProps}
    />
  )

  if (!label) {
    return containerClassName ? <div className={containerClassName}>{field}</div> : field
  }

  return (
    <div className={`flex flex-col gap-1.5 ${containerClassName}`}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink-muted">
        {label}
      </label>
      {field}
      {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
    </div>
  )
}
