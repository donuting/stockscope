import { useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { MARKET_MOVERS_WINDOW_DAYS, SIM_MAX_DATE, SIM_MIN_DATE, STARTING_CASH } from '../../utils/constants'
import { formatWholePrice } from '../../utils/formatters'
import Button from '../ui/Button'

const ACCOUNT_STEP = {
  page: 'login',
  title: 'Your Own Simulation',
  body: `Create a free account to get ${formatWholePrice(STARTING_CASH)} in virtual cash, start on any date from ${SIM_MIN_DATE.slice(0, 4)} to ${SIM_MAX_DATE.slice(0, 4)}, and step the clock forward a day, week, month, or year at a time.`,
}

const PORTFOLIO_STEP = {
  page: 'portfolio',
  title: 'Portfolio',
  body: 'Track your cash, holdings value, and net worth, trade straight from your positions, review past trades, or restart the simulation on a new date.',
}

const getTourSteps = (isAuthenticated) => [
  {
    page: 'home',
    title: 'Home',
    body: `A ticker tape of familiar names and the biggest gainers and losers over the last ${MARKET_MOVERS_WINDOW_DAYS} trading days, all from real historical closes.`,
  },
  {
    page: 'top',
    title: 'Top Stocks',
    body: 'Browse and search the full S&P 500 roster. Logged-in users can buy straight from the table or add names to a watchlist.',
  },
  {
    page: 'analysis',
    title: 'Analysis',
    body: 'Search any ticker for trailing returns, its 52-week range, and a price chart across multiple timeframes, all as of your simulated date.',
  },
  isAuthenticated ? PORTFOLIO_STEP : ACCOUNT_STEP,
  {
    page: 'about',
    title: 'About',
    body: 'And you can learn more about me and the motivation behind this project here!',
  },
]

export default function DemoTour({ stepIndex, onStep, onExit, navigate }) {
  const { isAuthenticated } = useAuth()
  const steps = getTourSteps(isAuthenticated)
  const step = steps[stepIndex]
  const isLast = stepIndex === steps.length - 1

  useEffect(() => {
    navigate(step.page)
    window.scrollTo({ top: 0 })
  }, [step.page, navigate])

  useEffect(() => {
    const handleKey = (event) => event.key === 'Escape' && onExit()
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onExit])

  return (
    <div
      role="dialog"
      aria-label="Site tour"
      className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-hairline-strong bg-surface-2 p-5 shadow-tour sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tabular-nums tracking-wide text-accent-text">
          Tour {stepIndex + 1}/{steps.length}
        </p>
        <button type="button" onClick={onExit} aria-label="Exit tour" className="flex h-7 w-7 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-3 hover:text-ink">
          <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true">
            <path d="m3 3 6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <h2 className="mt-2 text-base font-semibold text-ink">{step.title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-subtle">{step.body}</p>
      <div className="mt-4 flex items-center justify-between">
        <div className="flex gap-1.5" aria-hidden="true">
          {steps.map((item, index) => (
            <span
              key={item.page}
              className={`h-1 w-5 rounded-full transition-colors ${index <= stepIndex ? 'bg-accent' : 'bg-surface-3'}`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {stepIndex > 0 && (
            <Button variant="secondary" size="sm" onClick={() => onStep(stepIndex - 1)}>
              Back
            </Button>
          )}
          <Button size="sm" onClick={isLast ? onExit : () => onStep(stepIndex + 1)}>
            {isLast ? 'Finish' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  )
}
