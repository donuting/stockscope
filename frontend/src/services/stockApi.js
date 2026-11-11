/**
 * Stock, trading, watchlist, and simulator endpoints. The backend reads the account, and
 * with it the simulated date to price at, from the token: no call can ask about someone
 * else's account or a date of its choosing. Without a token, reads are for a guest.
 */
import { request } from './httpClient'
import { MARKET_MOVERS_COUNT } from '../utils/constants'

const tickerPath = (ticker) => encodeURIComponent(ticker)

// Real prices saved by scripts/buildGuestSnapshot.js. Guests see the dataset's latest date,
// which never changes, so they get it instantly without waking the backend.
const loadGuestSnapshot = async () => (await import('../data/guestSnapshot.json')).default

export const getStocks = async (token) => (token ? request('/stocks', { token }) : (await loadGuestSnapshot()).stocks)

export const getMarketMovers = async (token) =>
  token
    ? request('/stocks/market-movers', { token, params: { limit: MARKET_MOVERS_COUNT } })
    : (await loadGuestSnapshot()).movers

export const getStockAnalysis = (ticker, token) => request(`/stocks/${tickerPath(ticker)}/analysis`, { token })

export const getStockHistory = (ticker, range, token) =>
  request(`/stocks/${tickerPath(ticker)}/history`, { token, params: { range } })

export const getSimulatorStats = () => request('/simulator/stats', { background: true })

/** Starts waking the API host and the database as soon as someone arrives, so their first action is faster. */
export const wakeServer = () => getSimulatorStats().catch(() => {})

export const getPortfolio = (token) => request('/portfolio', { token })

export const getTransactions = (token) => request('/portfolio/transactions', { token })

/** `side` is 'buy' or 'sell'. `order.simDate` is the date this client priced the order at. */
export const placeOrder = (token, side, order) => request(`/trade/${side}`, { method: 'POST', token, body: order })

export const advanceSimDay = (token, days = 1) =>
  request('/simulator/next-day', { method: 'POST', token, body: { days } })

export const resetSimulation = (token, startDate) =>
  request('/simulator/reset', { method: 'POST', token, body: { startDate } })

export const getWatchlist = (token) => request('/watchlist', { token })

export const addToWatchlist = (token, ticker) => request('/watchlist', { method: 'POST', token, body: { ticker } })

export const removeFromWatchlist = (token, ticker) =>
  request(`/watchlist/${tickerPath(ticker)}`, { method: 'DELETE', token })
