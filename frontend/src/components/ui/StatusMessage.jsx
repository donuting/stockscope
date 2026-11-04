const TONE_CLASSES = {
  loading: 'text-slate-400',
  error: 'text-crypto-red',
  info: 'text-slate-300',
}

export default function StatusMessage({ tone = 'info', className = '', children }) {
  if (!children) return null

  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </p>
  )
}

export function AsyncStatus({ loading, error, loadingText = 'Loading...', className = '' }) {
  if (loading) {
    return (
      <StatusMessage tone="loading" className={className}>
        {loadingText}
      </StatusMessage>
    )
  }

  return (
    <StatusMessage tone="error" className={className}>
      {error}
    </StatusMessage>
  )
}
