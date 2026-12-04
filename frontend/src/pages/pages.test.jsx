/**
 * Page-level tests: real pages, context, hooks and API client, with only `fetch` replaced.
 * Each test lists the responses it expects to need, and reads back what the page sent.
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { AuthProvider } from '../context/AuthContext'
import Analysis from './Analysis'
import Home from './Home'
import Portfolio from './Portfolio'
import TopStocks from './TopStocks'

const USER = { id: 1, username: 'trader', cashBalance: 99881.63, simDate: '2020-01-02T00:00:00.000Z' }

/** Answers each request from `routes` (keyed "METHOD /path") and records what was sent. */
function stubApi(routes) {
  const requests = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const { pathname, search } = new URL(url)
    const key = `${init.method} ${pathname.slice(pathname.indexOf('/api') + '/api'.length)}`
    requests.push({ key, search, token: init.headers.Authorization, body: init.body && JSON.parse(init.body) })
    return new Response(JSON.stringify(routes[key] ?? { error: `No stub for ${key}` }), { status: key in routes ? 200 : 500 })
  })
  return { requests, sent: (key) => requests.filter((request) => request.key === key) }
}

function renderPage(page, { loggedIn = true } = {}) {
  if (loggedIn) localStorage.setItem('stockscope_auth', JSON.stringify({ token: 't', user: USER }))
  return render(<AuthProvider>{page}</AuthProvider>)
}

describe('Log out', () => {
  it('lands on Home, even from a page that requires a login', async () => {
    stubApi({ 'GET /auth/me': { user: USER } })
    localStorage.setItem('stockscope_auth', JSON.stringify({ token: 't', user: USER }))
    window.location.hash = '/portfolio'
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /Log Out/ }))

    expect(window.location.hash).toBe('#/home')
    window.location.hash = ''
  })
})

describe('Portfolio', () => {
  const routes = {
    'GET /auth/me': { user: USER },
    'GET /portfolio': {
      user: USER,
      holdings: [{ ticker: 'AAPL', quantity: 2, averagePrice: 10.12, currentPrice: 12, marketValue: 24, unrealizedPnl: 3.76 }],
      totals: { cashBalance: 99881.63, holdingsValue: 24, netWorth: 99905.63, positions: 1 },
    },
    'GET /portfolio/transactions': [
      { id: 2, ticker: 'AAPL', side: 'SELL', quantity: 1, price: 12, total: 12, realizedPnl: 1.88, simDate: '2020-01-03T00:00:00.000Z' },
      { id: 1, ticker: 'AAPL', side: 'BUY', quantity: 3, price: 10.123, total: 30.37, realizedPnl: null, simDate: null },
    ],
    'POST /trade/buy': { user: { ...USER, cashBalance: 99869.63 } },
  }

  it('shows totals, holdings and the recent trades with their simulated dates', async () => {
    stubApi(routes)
    renderPage(<Portfolio navigate={vi.fn()} />)

    expect(await screen.findByText('$99,905.63')).toBeInTheDocument()
    const [sold, bought] = within(screen.getByRole('heading', { name: 'Recent Trades' }).parentElement).getAllByRole('row').slice(1)
    expect(sold).toHaveTextContent('Jan 3, 2020')
    expect(sold).toHaveTextContent('$1.88')
    expect(bought).toHaveTextContent('—') // a trade from before dates were recorded
  })

  it('prices a buy at the date on screen and keeps the page up while it reloads', async () => {
    const api = stubApi(routes)
    const user = userEvent.setup()
    renderPage(<Portfolio navigate={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Buy' }))

    await waitFor(() => expect(api.sent('GET /portfolio')).toHaveLength(2))
    expect(api.sent('POST /trade/buy')[0].body).toEqual({ ticker: 'AAPL', quantity: 1, simDate: '2020-01-02' })
    expect(screen.queryByText('Loading your portfolio...')).not.toBeInTheDocument()
  })

  it('stops an oversized sell before it is sent', async () => {
    const api = stubApi(routes)
    const user = userEvent.setup()
    renderPage(<Portfolio navigate={vi.fn()} />)

    const quantity = await screen.findByLabelText('Quantity of AAPL shares')
    await user.clear(quantity)
    await user.type(quantity, '5')
    await user.click(screen.getByRole('button', { name: 'Sell' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('You only own 2 shares of AAPL.')
    expect(api.sent('POST /trade/sell')).toHaveLength(0)
  })

  it('sends a guest to the login page', async () => {
    const navigate = vi.fn()
    renderPage(<Portfolio navigate={navigate} />, { loggedIn: false })

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('login'))
  })
})

describe('Top Stocks', () => {
  it('buys with the token and the date on screen, then confirms', async () => {
    const api = stubApi({
      'GET /auth/me': { user: USER },
      'GET /stocks': [{ ticker: 'AAPL', name: 'Apple', price: 10.12, delta: 1.5 }],
      'GET /watchlist': [],
      'POST /trade/buy': { user: USER },
    })
    const user = userEvent.setup()
    renderPage(<TopStocks navigate={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Buy' }))

    expect(await screen.findByText('Bought 1 share of AAPL.')).toBeInTheDocument()
    expect(api.sent('GET /stocks')[0]).toMatchObject({ token: 'Bearer t', search: '' })
    expect(api.sent('POST /trade/buy')[0].body).toEqual({ ticker: 'AAPL', quantity: 1, simDate: '2020-01-02' })
  })

  it('can buy a stock that moved to the watchlist', async () => {
    const stock = { ticker: 'AAPL', name: 'Apple', price: 10.12, delta: 1.5 }
    const api = stubApi({
      'GET /auth/me': { user: USER },
      'GET /stocks': [stock],
      'GET /watchlist': [stock],
      'POST /trade/buy': { user: USER },
    })
    const user = userEvent.setup()
    renderPage(<TopStocks navigate={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Buy' }))

    expect(await screen.findByText('Bought 1 share of AAPL.')).toBeInTheDocument()
    expect(api.sent('POST /trade/buy')[0].body.ticker).toBe('AAPL')
  })
})

describe('Home', () => {
  it("builds the ticker tape from the logged-in user's own date, not from fixed prices", async () => {
    stubApi({
      'GET /auth/me': { user: USER },
      'GET /stocks': [{ ticker: 'AAPL', name: 'Apple', price: 10.12, delta: 1.5 }, { ticker: 'ZZZ', name: 'Not on the tape', price: 5, delta: 0 }],
      'GET /stocks/market-movers': { windowStart: null, windowEnd: null, gainers: [], losers: [] },
      'GET /simulator/stats': { totalTrades: 4, totalDaysSimulated: 1 },
    })
    const { container } = renderPage(<Home />)

    await waitFor(() => expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('AAPL10.12'))
    expect(container.querySelector('[aria-hidden="true"]')).not.toHaveTextContent('ZZZ')
  })
})

describe('Analysis', () => {
  it('reloads only the chart when the range changes', async () => {
    const points = [1, 2, 3].map((day) => ({ date: `2025-12-0${day}T00:00:00.000Z`, close: 270 + day }))
    const api = stubApi({
      'GET /stocks/AAPL/analysis': {
        ticker: 'AAPL', name: 'Apple Inc.', sector: 'Technology', asOf: '2025-12-30T00:00:00.000Z',
        price: 273.08, high: 275, low: 271, volume: 1_000_000,
        returns: { oneWeek: 1.2, oneMonth: -3.4, sixMonths: 10, ytd: 12, oneYear: 20 },
        fiftyTwoWeek: { high: 300, low: 150 },
      },
      'GET /stocks/AAPL/history': { ticker: 'AAPL', range: '1W', points },
    })
    const user = userEvent.setup()
    renderPage(<Analysis />, { loggedIn: false })

    await user.type(screen.getByLabelText('Search for a stock to analyze'), 'AAPL')
    await screen.findByRole('button', { name: /^AAPL/ })
    await user.keyboard('{Enter}')
    expect(await screen.findByText('$273.08')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: '1M' }))

    await waitFor(() => expect(api.sent('GET /stocks/AAPL/history').map((request) => request.search)).toEqual(['?range=1W', '?range=1M']))
    expect(api.sent('GET /stocks/AAPL/analysis')).toHaveLength(1)
    expect(screen.getByText('$273.08')).toBeInTheDocument()
  })
})
