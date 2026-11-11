/** Where raw numbers and dates become text. Intl formatters are built once because they're costly. */
import { NO_VALUE_PLACEHOLDER } from './constants'

const LOCALE = 'en-US'
const CURRENCY = { style: 'currency', currency: 'USD' }

const priceFormatter = new Intl.NumberFormat(LOCALE, CURRENCY)
const wholePriceFormatter = new Intl.NumberFormat(LOCALE, { ...CURRENCY, maximumFractionDigits: 0 })
const largeNumberFormatter = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 })
const countFormatter = new Intl.NumberFormat(LOCALE)
// UTC because simDate is date-only, and a local time zone would shift it by a day.
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
const shortDateFormatter = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', timeZone: 'UTC' })

// A null price means "no close on this date", such as a ticker that hadn't listed yet, not $0.00.
export const formatPrice = (value) => (value == null ? NO_VALUE_PLACEHOLDER : priceFormatter.format(value))
export const formatWholePrice = (value) => wholePriceFormatter.format(value)
export const formatLargeNumber = (value) => largeNumberFormatter.format(value)
export const formatCount = (value) => countFormatter.format(value)
export const formatDate = (value) => dateFormatter.format(new Date(value))
export const formatShortDate = (value) => shortDateFormatter.format(new Date(value))
/** The YYYY-MM-DD form the API takes dates in. */
export const toApiDate = (value) => new Date(value).toISOString().slice(0, 10)

export const pluralize = (count, noun) => (count === 1 ? noun : `${noun}s`)

// A null delta means "couldn't be computed", which is different from a change of 0.
export const formatDelta = (delta) =>
  delta == null ? NO_VALUE_PLACEHOLDER : `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}%`

export const formatDeltaMagnitude = (delta) =>
  delta == null ? NO_VALUE_PLACEHOLDER : `${Math.abs(delta).toFixed(2)}%`

export const deltaArrow = (delta) => (delta >= 0 ? '▲' : '▼')

// A text class rather than a hex, so SVG marks can inherit it through currentColor.
export const toneClass = (isPositive) => (isPositive ? 'text-crypto-green' : 'text-crypto-red')

export const deltaToneClass = (delta) => (delta == null ? 'text-slate-500' : toneClass(delta >= 0))
