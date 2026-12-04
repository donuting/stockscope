import { useAuth } from '../../hooks/useAuth'
import { getNavRoutes } from '../../routes'
import Button from '../ui/Button'
import LogoMark from './LogoMark'
import SimClock from './SimClock'
import ThemeToggle from './ThemeToggle'

export default function Navbar({ currentPage, navigate, onStartTour }) {
  const { isAuthenticated, user, logout } = useAuth()

  const navRoutes = getNavRoutes(isAuthenticated)

  const handleLogout = () => {
    logout()
    navigate('home')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/75 backdrop-blur-md">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-6 px-3 py-2.5 sm:px-8"
      >
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-tight text-ink"
        >
          <LogoMark />
          <span className={isAuthenticated ? 'sr-only sm:not-sr-only' : ''}>StockScope</span>
        </button>
        <div className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:px-0">
          {navRoutes.map((route) => {
            const isCurrent = currentPage === route.id

            return (
              <button
                key={route.id}
                type="button"
                onClick={() => navigate(route.id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  isCurrent
                    ? 'bg-surface-3 text-ink shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]'
                    : 'text-ink-subtle hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {route.label}
              </button>
            )
          })}
        </div>
        {/* Beside the page links, so the left side holds everything about browsing. */}
        <ThemeToggle />
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1 sm:gap-2">
          {isAuthenticated && user?.simDate && <SimClock simDate={user.simDate} />}
          <Button variant="ghost" size="xs" onClick={onStartTour} className="sm:h-8 sm:px-3 sm:text-[13px]">
            Demo
          </Button>
          {isAuthenticated ? (
            <Button variant="secondary" size="sm" onClick={handleLogout}>
              Log Out
              {user?.username && <span className="hidden sm:inline"> ({user.username})</span>}
            </Button>
          ) : (
            <Button size="sm" onClick={() => navigate('login')}>
              Log In
            </Button>
          )}
        </div>
      </nav>
    </header>
  )
}
