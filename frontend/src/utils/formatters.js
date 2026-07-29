const priceFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
})

const largeNumberFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1
})

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC' // simDate is a date-only value; UTC avoids off-by-one from local timezone shifting it a day
})

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC'
})

export const formatPrice = (number) => priceFormatter.format(number)

export const formatLargeNumber = (number) => largeNumberFormatter.format(number)

export const formatDate = (value) => dateFormatter.format(new Date(value))

export const formatShortDate = (value) => shortDateFormatter.format(new Date(value))