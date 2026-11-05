/**
 * Stock, trading, watchlist, and simulator endpoints. Reads take an optional `asOf`: the
 * user's simDate, or nothing for the dataset's latest date. The backend gets the account
 * from the token, so no call can ask about someone else's.
 */
import { request, toApiDate } from './httpClient'
import { MARKET_MOVERS_COUNT } from '../utils/constants'

const asOfParams = (asOf) => ({ asOf: asOf ? toApiDate(asOf) : undefined })
const tickerPath = (ticker) => encodeURIComponent(ticker)

// Real prices saved by scripts/buildGuestSnapshot.js. Guests see the dataset's latest date,
// which never changes, so they get it instantly without waking the backend.
const loadGuestSnapshot = async () => (await import('../data/guestSnapshot.json')).default

export const getStocks = async (asOf) =>
  asOf ? request('/stocks', { params: asOfParams(asOf) }) : (await loadGuestSnapshot()).stocks

export const getMarketMovers = async (asOf) =>
  asOf
    ? request('/stocks/market-movers', { params: { limit: MARKET_MOVERS_COUNT, ...asOfParams(asOf) } })
    : (await loadGuestSnapshot()).movers

export const getStockAnalysis = (ticker, asOf) =>
  request(`/stocks/${tickerPath(ticker)}/analysis`, { params: asOfParams(asOf) })

export const getStockHistory = (ticker, range, asOf) =>
  request(`/stocks/${tickerPath(ticker)}/history`, { params: { range, ...asOfParams(asOf) } })

export const getSimulatorStats = () => request('/simulator/stats', { background: true })

/** Starts waking Render and the database as soon as someone arrives, so their first action is faster. */
export const wakeServer = () => getSimulatorStats().catch(() => {})

export const getPortfolio = (token) => request('/portfolio', { token })

const executeTrade = (side) => (token, ticker, quantity) =>
  request(`/trade/${side}`, { method: 'POST', token, body: { ticker, quantity } })

export const buyStock = executeTrade('buy')
export const sellStock = executeTrade('sell')

export const advanceSimDay = (token, days = 1) =>
  request('/simulator/next-day', { method: 'POST', token, body: { days } })

export const resetSimulation = (token, startDate) =>
  request('/simulator/reset', { method: 'POST', token, body: { startDate } })

export const getWatchlist = (token, asOf) => request('/watchlist', { token, params: asOfParams(asOf) })

export const addToWatchlist = (token, ticker) => request('/watchlist', { method: 'POST', token, body: { ticker } })

export const removeFromWatchlist = (token, ticker) =>
  request(`/watchlist/${tickerPath(ticker)}`, { method: 'DELETE', token })
