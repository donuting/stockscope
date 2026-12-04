import { useServerWaking } from '../../hooks/useServerWaking'

export default function WakingBanner() {
  if (!useServerWaking()) return null

  return (
    <p
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-hairline bg-surface-1 px-4 py-2 text-center text-[13px] text-ink-muted"
    >
      <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-accent-text" aria-hidden="true" />
      <span>
        Waking up the server. It sleeps when idle on its free tier, so the first request after a while can take
        up to two minutes. Hang tight.
      </span>
    </p>
  )
}
