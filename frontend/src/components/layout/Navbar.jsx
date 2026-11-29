import { useAuth } from '../../hooks/useAuth'
import { getNavRoutes } from '../../routes'
import Button from '../ui/Button'
import SimClock from './SimClock'

export default function Navbar({ currentPage, navigate, onStartTour }) {
  const { isAuthenticated, user, logout } = useAuth()

  const navRoutes = getNavRoutes(isAuthenticated)

  const handleLogout = () => {
    logout()
    navigate('home')
  }

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-bg-card px-4 py-4 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.1)] sm:px-8">
      <button
        type="button"
        onClick={() => navigate('home')}
        className="font-mono text-lg font-bold text-slate-50"
      >
        StockScope
      </button>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {navRoutes.map((route) => {
          const isCurrent = currentPage === route.id

          return (
            <button
              key={route.id}
              type="button"
              onClick={() => navigate(route.id)}
              aria-current={isCurrent ? 'page' : undefined}
              className={`text-base transition-colors ${
                isCurrent
                  ? 'font-bold text-crypto-green'
                  : 'font-normal text-slate-50 hover:text-slate-300'
              }`}
            >
              {route.label}
            </button>
          )
        })}
        {isAuthenticated && user?.simDate && <SimClock simDate={user.simDate} />}
        <Button variant="buy" size="sm" onClick={onStartTour} className="py-1.5">
          Demo
        </Button>

        {isAuthenticated ? (
          <Button variant="secondary" size="sm" onClick={handleLogout} className="py-1.5">
            Log Out{user?.username ? ` (${user.username})` : ''}
          </Button>
        ) : (
          <Button size="sm" onClick={() => navigate('login')} className="py-1.5">
            Log In
          </Button>
        )}
      </div>
    </nav>
  )
}
