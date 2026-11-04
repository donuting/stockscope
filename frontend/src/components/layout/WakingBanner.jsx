import { useServerWaking } from '../../hooks/useServerWaking'

export default function WakingBanner() {
  if (!useServerWaking()) return null

  return (
    <p role="status" aria-live="polite" className="bg-bg-dark px-8 py-2 text-center text-sm text-slate-300">
      Waking up the server. It sleeps when idle, so the first request after a while can take up to two minutes. Hang
      tight.
    </p>
  )
}
