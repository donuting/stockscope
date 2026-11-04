/**
 * The navbar's simulated clock: a split button whose left half runs the selected
 * interval and whose right half opens a menu. Choosing from the menu also runs it.
 */
import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { formatDate } from '../../utils/formatters'
import Button from '../ui/Button'
import TextInput from '../ui/TextInput'

const INTERVAL_PRESETS = [
  { days: 1, label: '+1 Day' },
  { days: 7, label: '+1 Week' },
  { days: 30, label: '+1 Month' },
  { days: 365, label: '+1 Year' },
]
const DEFAULT_INTERVAL_DAYS = 1
const MENU_ITEM_CLASSES = 'block w-full px-3 py-2 text-left text-sm transition-colors hover:bg-slate-800'

function CustomIntervalForm({ onSubmit }) {
  const [value, setValue] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const days = Number(value)
    if (Number.isInteger(days) && days > 0) onSubmit(days)
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-1 border-t border-slate-700 p-2">
      <TextInput
        type="number"
        min="1"
        // This replaces the button that held focus. A ref callback because jsx-a11y bans autoFocus.
        ref={(node) => node?.focus()}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Days"
        aria-label="Number of days to advance"
        fullWidth={false}
        className="w-16 px-2 py-1 text-sm"
      />
      <Button type="submit" variant="buy" size="sm" className="px-2 py-1 text-xs">
        Go
      </Button>
    </form>
  )
}

function IntervalMenu({ selectedDays, onSelect, onClose }) {
  const [showCustom, setShowCustom] = useState(false)

  return (
    <>
      {/* Closes the menu on any outside click, without a document-level listener. */}
      <div className="fixed inset-0 z-10" aria-hidden="true" onClick={onClose} />
      <div
        role="menu"
        tabIndex={-1}
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
        className="absolute right-0 top-full z-20 mt-1 w-40 overflow-hidden rounded-md border border-slate-700 bg-bg-card shadow-lg"
      >
        {INTERVAL_PRESETS.map(({ days, label }) => (
          <button
            key={days}
            type="button"
            role="menuitem"
            onClick={() => onSelect(days)}
            className={`${MENU_ITEM_CLASSES} ${selectedDays === days ? 'text-crypto-green' : 'text-slate-200'}`}
          >
            {label}
          </button>
        ))}
        {showCustom ? (
          <CustomIntervalForm onSubmit={onSelect} />
        ) : (
          <button
            type="button"
            role="menuitem"
            onClick={() => setShowCustom(true)}
            className={`${MENU_ITEM_CLASSES} border-t border-slate-700 text-slate-200`}
          >
            Custom Interval...
          </button>
        )}
      </div>
    </>
  )
}

export default function SimClock({ simDate }) {
  const { advanceDay } = useAuth()
  const [advancing, setAdvancing] = useState(false)
  const [notice, setNotice] = useState('')
  const [intervalDays, setIntervalDays] = useState(DEFAULT_INTERVAL_DAYS)
  const [menuOpen, setMenuOpen] = useState(false)

  const currentLabel =
    INTERVAL_PRESETS.find((preset) => preset.days === intervalDays)?.label ?? `+${intervalDays} Days`

  const runAdvance = async (days) => {
    setAdvancing(true)
    setNotice('')

    try {
      const result = await advanceDay(days)
      if (result.atEnd) setNotice(result.message)
    } catch (error) {
      setNotice(error.message || 'Failed to advance the simulation.')
    } finally {
      setAdvancing(false)
    }
  }

  const handleSelectInterval = (days) => {
    setIntervalDays(days)
    setMenuOpen(false)
    runAdvance(days)
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5">
        <span className="font-mono text-sm text-slate-300">{formatDate(simDate)}</span>
        <div className="relative flex">
          <Button
            variant="buy"
            size="sm"
            onClick={() => runAdvance(intervalDays)}
            disabled={advancing}
            title={notice || `Advance ${currentLabel.toLowerCase()}`}
            className="rounded-r-none border-r-0 px-2 py-0.5 text-xs font-semibold"
          >
            {advancing ? '...' : currentLabel}
          </Button>
          <Button
            variant="buy"
            size="sm"
            onClick={() => setMenuOpen((open) => !open)}
            disabled={advancing}
            aria-label="Choose jump interval"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="rounded-l-none px-1.5 py-0.5 text-xs"
          >
            ▼
          </Button>
          {menuOpen && (
            <IntervalMenu
              selectedDays={intervalDays}
              onSelect={handleSelectInterval}
              onClose={() => setMenuOpen(false)}
            />
          )}
        </div>
      </div>
      {notice && (
        <p role="status" aria-live="polite" className="text-sm text-crypto-red">
          {notice}
        </p>
      )}
    </div>
  )
}
