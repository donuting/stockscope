/**
 * Stock, trading, watchlist, and simulator endpoints. Reads take an optional `asOf`: the
 * user's simDate, or nothing for the dataset's latest date. The backend gets the account
 * from the token, so no call can ask about someone else's.
 */
import { request, toApiDate } from './httpClient'
import { MOCK_STOCKS } from './mockStocks'
import { MARKET_MOVERS_COUNT } from '../utils/constants'

const asOfParams = (asOf) => ({ asOf: asOf ? toApiDate(asOf) : undefined })
const tickerPath = (ticker) => encodeURIComponent(ticker)

/** In local development, a missing API or empty database falls back to mock data. Never in production. */
export async function getStocks(asOf) {
  const stocks = request('/stocks', { params: asOfParams(asOf) })
  if (!import.meta.env.DEV) return stocks

  return stocks.then(
    (result) => (result.length > 0 ? result : MOCK_STOCKS),
    (error) => {
      console.warn('getStocks() falling back to mock data:', error)
      return MOCK_STOCKS
    }
  )
}

export const getMarketMovers = (asOf, limit = MARKET_MOVERS_COUNT) =>
  request('/stocks/market-movers', { params: { limit, ...asOfParams(asOf) } })

export const getStockAnalysis = (ticker, asOf) =>
  request(`/stocks/${tickerPath(ticker)}/analysis`, { params: asOfParams(asOf) })

export const getStockHistory = (ticker, range, asOf) =>
  request(`/stocks/${tickerPath(ticker)}/history`, { params: { range, ...asOfParams(asOf) } })

export const getSimulatorStats = () => request('/simulator/stats')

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
