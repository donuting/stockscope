const BASE_CLASSES =
  'rounded-md border border-slate-700 bg-bg-dark px-3 py-2 text-slate-50 focus:border-crypto-green focus:outline-none'

// Width is a prop because a `w-16` in className can't reliably beat a built-in `w-full`:
// Tailwind resolves conflicts by stylesheet order. Without `label`, pass `aria-label`.
export default function TextInput({
  id,
  label,
  hint,
  type = 'text',
  fullWidth = true,
  className = '',
  containerClassName = '',
  ...inputProps
}) {
  const field = (
    <input
      id={id}
      type={type}
      className={`${BASE_CLASSES} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...inputProps}
    />
  )

  if (!label) {
    return containerClassName ? <div className={containerClassName}>{field}</div> : field
  }

  return (
    <div className={containerClassName}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-300">
        {label}
      </label>
      <div className="mt-1">{field}</div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}
