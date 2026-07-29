import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { formatDate } from '../../utils/formatters'

const INTERVAL_PRESETS = [
  { days: 1, label: '+1 Day' },
  { days: 7, label: '+1 Week' },
  { days: 30, label: '+1 Month' },
  { days: 365, label: '+1 Year' },
]

export default function Navbar({ setCurrentPage, currentPage }) {
  const { isAuthenticated, user, logout, advanceDay } = useAuth()
  const [advancing, setAdvancing] = useState(false)
  const [endMessage, setEndMessage] = useState('')
  const [intervalDays, setIntervalDays] = useState(1)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [showCustomInput, setShowCustomInput] = useState(false)
  const [customValue, setCustomValue] = useState('')

  const links = [
    { id: 'home', label: 'Home' },
    { id: 'top', label: 'Top Stocks' },
    { id: 'analysis', label: 'Analysis' },
    { id: 'about', label: 'About' },
    ...(isAuthenticated ? [{ id: 'portfolio', label: 'Portfolio' }] : []),
  ]

  const currentLabel = INTERVAL_PRESETS.find((preset) => preset.days === intervalDays)?.label
    ?? `+${intervalDays} Days`

  const handleLogout = () => {
    logout()
    setCurrentPage('home')
  }

  const runAdvance = async (days) => {
    setAdvancing(true)
    setEndMessage('')

    const result = await advanceDay(days)

    if (result?.atEnd) {
      setEndMessage(result.message || "You've reached the end of the simulation.")
    }

    setAdvancing(false)
  }

  // Primary button: just runs whatever interval is currently selected.
  const handlePrimaryClick = () => runAdvance(intervalDays)

  // Dropdown option: becomes the new default AND runs immediately —
  // selecting an action executes it, same as clicking the primary
  // button would. After this, repeated primary clicks reuse the choice.
  const handlePresetSelect = (days) => {
    setIntervalDays(days)
    setDropdownOpen(false)
    setShowCustomInput(false)
    runAdvance(days)
  }

  const handleCustomSubmit = (event) => {
    event.preventDefault()
    const parsed = Number.parseInt(customValue, 10)

    if (!Number.isInteger(parsed) || parsed <= 0) {
      return
    }

    setCustomValue('')
    handlePresetSelect(parsed)
  }

  const closeDropdown = () => {
    setDropdownOpen(false)
    setShowCustomInput(false)
  }

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 bg-bg-card px-8 py-4 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.1)]">
      <button
        type="button"
        onClick={() => setCurrentPage('home')}
        className="font-mono text-lg font-bold text-slate-50"
      >
        StockScope
      </button>

      <div className="flex items-center gap-6">
        {links.map((link) => (
          <button
            key={link.id}
            type="button"
            onClick={() => setCurrentPage(link.id)}
            className={`text-base transition-colors ${
              currentPage === link.id
                ? 'font-bold text-crypto-green'
                : 'font-normal text-slate-50 hover:text-slate-300'
            }`}
          >
            {link.label}
          </button>
        ))}

        {isAuthenticated && user?.simDate && (
          <div className="flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5">
            <span className="font-mono text-sm text-slate-300">{formatDate(user.simDate)}</span>

            <div className="relative flex">
              <button
                type="button"
                onClick={handlePrimaryClick}
                disabled={advancing}
                className="rounded-l border border-r-0 border-crypto-green px-2 py-0.5 text-xs font-semibold text-crypto-green transition-colors hover:bg-crypto-green hover:text-bg-dark disabled:opacity-50"
                title={endMessage || `Advance ${currentLabel.toLowerCase()}`}
              >
                {advancing ? '...' : currentLabel}
              </button>
              <button
                type="button"
                onClick={() => setDropdownOpen((open) => !open)}
                disabled={advancing}
                className="rounded-r border border-crypto-green px-1.5 py-0.5 text-xs text-crypto-green transition-colors hover:bg-crypto-green hover:text-bg-dark disabled:opacity-50"
                aria-label="Choose jump interval"
              >
                ▼
              </button>

              {dropdownOpen && (
                <>
                  {/* Click-outside-to-close, without needing a ref + document listener */}
                  <div className="fixed inset-0 z-10" onClick={closeDropdown} />
                  <div className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-md border border-slate-700 bg-bg-card shadow-lg">
                    {INTERVAL_PRESETS.map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => handlePresetSelect(preset.days)}
                        className={`block w-full px-3 py-2 text-left text-sm transition-colors hover:bg-slate-800 ${
                          intervalDays === preset.days ? 'text-crypto-green' : 'text-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}

                    {!showCustomInput ? (
                      <button
                        type="button"
                        onClick={() => setShowCustomInput(true)}
                        className="block w-full border-t border-slate-700 px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-slate-800"
                      >
                        Custom Interval...
                      </button>
                    ) : (
                      <form onSubmit={handleCustomSubmit} className="flex items-center gap-1 border-t border-slate-700 p-2">
                        <input
                          type="number"
                          min="1"
                          autoFocus
                          value={customValue}
                          onChange={(event) => setCustomValue(event.target.value)}
                          placeholder="Days"
                          className="w-16 rounded border border-slate-700 bg-bg-dark px-2 py-1 text-sm text-slate-50 focus:border-crypto-green focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded border border-crypto-green px-2 py-1 text-xs text-crypto-green transition-colors hover:bg-crypto-green hover:text-bg-dark"
                        >
                          Go
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {isAuthenticated ? (
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 transition-colors hover:border-crypto-red hover:text-crypto-red"
          >
            Log Out{user?.username ? ` (${user.username})` : ''}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCurrentPage('login')}
            className="rounded-md bg-crypto-green px-3 py-1.5 text-sm font-semibold text-bg-dark transition-opacity hover:opacity-90"
          >
            Log In
          </button>
        )}
      </div>

      {endMessage && (
        <p className="w-full text-right text-sm text-crypto-red">{endMessage}</p>
      )}
    </nav>
  )
}