import { describe, expect, it } from 'vitest'
import { formatDate, formatDelta, formatDeltaMagnitude, formatPrice, deltaToneClass, pluralize, toApiDate } from './formatters'
import { matchesStockQuery } from './stockSearch'
import { parseTradeQuantity, validateSellQuantity } from './trade'
import * as constants from './constants'
import * as simulator from '../../../backend/src/config/simulator.js'
import { MARKET_MOVERS_WINDOW_DAYS } from '../../../backend/src/config/market.js'
import * as authRules from '../../../backend/src/validators/authValidator.js'
import { createProjection, hasEnoughPoints, pickEvenlySpacedIndexes, toPolylinePoints } from './chartGeometry'
import { getNavRoutes, isValidRouteId } from '../routes'

describe('matchesStockQuery', () => {
  const stock = { ticker: 'AAPL', name: 'Apple Inc.' }

  it('matches ticker or name, ignoring case and whitespace', () => {
    expect(matchesStockQuery(stock, ' aap ')).toBe(true)
    expect(matchesStockQuery(stock, 'apple')).toBe(true)
    expect(matchesStockQuery(stock, 'tesla')).toBe(false)
  })

  it('tolerates a missing name', () => {
    expect(matchesStockQuery({ ticker: 'X', name: null }, 'y')).toBe(false)
  })
})

describe('formatters', () => {
  it('shows a missing price as a placeholder rather than $0.00', () => {
    expect(formatPrice(null)).toBe('—')
    expect(formatPrice(0)).toBe('$0.00')
  })

  it('keeps "no value" distinct from zero', () => {
    expect(formatDelta(null)).toBe('—')
    expect(formatDelta(0)).toBe('+0.00%')
    expect(formatDelta(-2.184)).toBe('-2.18%')
    expect(formatDeltaMagnitude(-2.184)).toBe('2.18%')
  })

  it('colours gains, losses, and missing values', () => {
    expect(deltaToneClass(1)).toBe('text-crypto-green')
    expect(deltaToneClass(-1)).toBe('text-crypto-red')
    expect(deltaToneClass(undefined)).toBe('text-slate-500')
  })

  it('formats date-only values without a time-zone shift', () => {
    expect(formatDate('2020-01-02T00:00:00.000Z')).toBe('Jan 2, 2020')
  })

  it('narrows dates to the YYYY-MM-DD the API takes', () => {
    expect(toApiDate('2020-01-02T00:00:00.000Z')).toBe('2020-01-02')
  })

  it('pluralizes', () => {
    expect(pluralize(1, 'share')).toBe('share')
    expect(pluralize(2, 'share')).toBe('shares')
  })
})

describe('parseTradeQuantity', () => {
  it.each(['1', '25', ' 3 '])('accepts %j', (value) => {
    expect(parseTradeQuantity(value)).toEqual({ quantity: Number(value.trim()) })
  })

  it.each(['', '0', '-4', 'abc', '2.7', '1e3', '12abc'])('rejects %j', (value) => {
    expect(parseTradeQuantity(value)).toHaveProperty('error')
  })

  it('caps the order size to match the backend', () => {
    expect(parseTradeQuantity(String(constants.MAX_TRADE_QUANTITY))).toHaveProperty('quantity')
    expect(parseTradeQuantity(String(constants.MAX_TRADE_QUANTITY + 1))).toHaveProperty('error')
  })
})

describe('validateSellQuantity', () => {
  it('blocks selling more than owned', () => {
    expect(validateSellQuantity(5, 1, 'AAPL')).toBe('You only own 1 share of AAPL.')
    expect(validateSellQuantity(1, 1, 'AAPL')).toBeNull()
  })
})

describe('chart geometry', () => {
  it('needs two points to draw a line', () => {
    expect(hasEnoughPoints([1])).toBe(false)
    expect(hasEnoughPoints(null)).toBe(false)
    expect(hasEnoughPoints([1, 2])).toBe(true)
  })

  it('maps the series into a 0-100 box with the max at the top', () => {
    const projection = createProjection([10, 20])
    expect(toPolylinePoints([10, 20], projection)).toBe('0,100 100,0')
  })

  it('does not divide by zero on a flat series', () => {
    const projection = createProjection([5, 5, 5])
    expect(Number.isFinite(projection.yPct(5))).toBe(true)
  })

  it('spaces axis labels evenly and never asks for more than exist', () => {
    expect(pickEvenlySpacedIndexes(10, 3)).toEqual([0, 5, 9])
    expect(pickEvenlySpacedIndexes(2, 5)).toEqual([0, 1])
    expect(pickEvenlySpacedIndexes(1, 5)).toEqual([0])
  })
})

describe('routes', () => {
  it('rejects unknown page ids', () => {
    expect(isValidRouteId('portfolio')).toBe(true)
    expect(isValidRouteId('javascript:alert(1)')).toBe(false)
  })

  it('hides auth-only pages from guests', () => {
    expect(getNavRoutes(false).map((route) => route.id)).not.toContain('portfolio')
    expect(getNavRoutes(true).map((route) => route.id)).toContain('portfolio')
  })
})

describe('constants mirrored from the backend', () => {
  it('match the values the backend enforces', () => {
    expect(constants.SIM_MIN_DATE).toBe(toApiDate(simulator.SIMULATOR_START_DATE))
    expect(constants.SIM_MAX_DATE).toBe(toApiDate(simulator.SIMULATOR_END_DATE))
    expect(constants.STARTING_CASH).toBe(simulator.DEFAULT_CASH_BALANCE)
    expect(constants.MAX_TRADE_QUANTITY).toBe(simulator.MAX_TRADE_QUANTITY)
    expect(constants.MARKET_MOVERS_WINDOW_DAYS).toBe(MARKET_MOVERS_WINDOW_DAYS)
    expect(constants).toMatchObject({
      USERNAME_MIN_LENGTH: authRules.USERNAME_MIN_LENGTH,
      USERNAME_MAX_LENGTH: authRules.USERNAME_MAX_LENGTH,
      PASSWORD_MIN_LENGTH: authRules.PASSWORD_MIN_LENGTH,
      EMAIL_MAX_LENGTH: authRules.EMAIL_MAX_LENGTH,
    })
  })
})
