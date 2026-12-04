import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import ErrorBoundary from './layout/ErrorBoundary'
import StatusMessage from './ui/StatusMessage'
import { AuthProvider } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import Login from '../pages/Login'
import SimClock from './layout/SimClock'
import DemoTour from './layout/DemoTour'
import WakingBanner from './layout/WakingBanner'
import { request } from '../services/httpClient'
import { getMarketMovers, getStocks } from '../services/stockApi'

vi.mock('../services/authApi', () => ({
  getCurrentUserRequest: vi.fn(),
  loginRequest: vi.fn(),
  registerRequest: vi.fn(),
}))

const authApi = await import('../services/authApi')

describe('ErrorBoundary', () => {
  function Bomb({ explode }) {
    if (explode) {
      throw new Error('render failure')
    }

    return <p>page content</p>
  }

  function Harness() {
    const [explode, setExplode] = useState(true)

    return (
      <>
        <button type="button" onClick={() => setExplode(false)}>
          fix it
        </button>
        <ErrorBoundary>
          <Bomb explode={explode} />
        </ErrorBoundary>
      </>
    )
  }

  it('replaces a crashed page with a message and recovers on retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    render(<Harness />)

    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i)
    // Siblings outside the boundary keep working.
    await user.click(screen.getByRole('button', { name: 'fix it' }))
    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(screen.getByText('page content')).toBeInTheDocument()
  })
})

describe('StatusMessage', () => {
  it('announces errors assertively and other messages politely', () => {
    const { rerender } = render(<StatusMessage tone="error">Failed</StatusMessage>)
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive')

    rerender(<StatusMessage tone="info">Done</StatusMessage>)
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })

  it('renders nothing without content', () => {
    const { container } = render(<StatusMessage tone="error">{''}</StatusMessage>)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('AuthProvider session refresh', () => {
  const storedSession = { token: 'stored-token', user: { username: 'trader', simDate: '2020-01-02' } }

  function WhoAmI() {
    const { user } = useAuth()
    return <p>{user ? `signed in as ${user.username}` : 'signed out'}</p>
  }

  const renderWithStoredSession = () => {
    localStorage.setItem('stockscope_auth', JSON.stringify(storedSession))
    render(
      <AuthProvider>
        <WhoAmI />
      </AuthProvider>
    )
  }

  it('logs out when the server rejects the stored token', async () => {
    authApi.getCurrentUserRequest.mockImplementation((token) => request('/auth/me', { token }))
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"error":"Invalid or expired token"}', { status: 401 }))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    renderWithStoredSession()

    await waitFor(() => expect(screen.getByText('signed out')).toBeInTheDocument())
    expect(localStorage.getItem('stockscope_auth')).toBeNull()
  })

  it('keeps the session through a network failure', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    authApi.getCurrentUserRequest.mockRejectedValue(Object.assign(new Error('offline'), { status: 0 }))
    renderWithStoredSession()

    await waitFor(() => expect(authApi.getCurrentUserRequest).toHaveBeenCalled())
    expect(screen.getByText('signed in as trader')).toBeInTheDocument()
  })

  it('follows a logout made in another tab', async () => {
    authApi.getCurrentUserRequest.mockResolvedValue({ user: storedSession.user })
    renderWithStoredSession()
    expect(screen.getByText('signed in as trader')).toBeInTheDocument()

    localStorage.removeItem('stockscope_auth')
    window.dispatchEvent(new StorageEvent('storage', { key: 'stockscope_auth' }))

    expect(await screen.findByText('signed out')).toBeInTheDocument()
  })

  it('prices an order at the date on screen, and re-fetches the user when the account has moved on', async () => {
    authApi.getCurrentUserRequest.mockResolvedValue({ user: storedSession.user })
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{"error":"Your simulated date changed"}', { status: 409 }))

    function BuyButton() {
      const { trade } = useAuth()
      return <button onClick={() => trade('buy', 'AAPL', 1).catch(() => {})}>buy</button>
    }
    localStorage.setItem('stockscope_auth', JSON.stringify(storedSession))
    render(
      <AuthProvider>
        <BuyButton />
      </AuthProvider>
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'buy' }))

    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).toEqual({ ticker: 'AAPL', quantity: 1, simDate: '2020-01-02' })
    await waitFor(() => expect(authApi.getCurrentUserRequest).toHaveBeenCalledTimes(2))
  })

  it('survives corrupt stored JSON', () => {
    localStorage.setItem('stockscope_auth', '{not json')
    render(
      <AuthProvider>
        <WhoAmI />
      </AuthProvider>
    )
    expect(screen.getByText('signed out')).toBeInTheDocument()
  })
})

describe('Login page', () => {
  const renderLogin = (navigate = vi.fn()) => {
    render(
      <AuthProvider>
        <Login navigate={navigate} />
      </AuthProvider>
    )
    return navigate
  }

  it('labels every field', () => {
    renderLogin()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  it('shows the server error and stays put on a failed login', async () => {
    authApi.loginRequest.mockRejectedValue(new Error('Invalid username or password'))
    const user = userEvent.setup()
    const navigate = renderLogin()

    await user.type(screen.getByLabelText('Username'), 'trader')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('goes to the portfolio after a successful login', async () => {
    authApi.loginRequest.mockResolvedValue({ token: 't', user: { username: 'trader' } })
    authApi.getCurrentUserRequest.mockResolvedValue({ user: { username: 'trader' } })
    const user = userEvent.setup()
    const navigate = renderLogin()

    await user.type(screen.getByLabelText('Username'), 'trader')
    await user.type(screen.getByLabelText('Password'), 'right-password')
    await user.click(screen.getByRole('button', { name: /log in/i }))

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('portfolio'))
  })
})

describe('SimClock', () => {
  it('shows why an advance failed instead of failing silently', async () => {
    localStorage.setItem('stockscope_auth', JSON.stringify({ token: 't', user: { username: 'u', simDate: '2020-01-02' } }))
    authApi.getCurrentUserRequest.mockResolvedValue({ user: { username: 'u', simDate: '2020-01-02' } })
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    const user = userEvent.setup()
    render(
      <AuthProvider>
        <SimClock simDate="2020-01-02" />
      </AuthProvider>
    )

    await user.click(screen.getByRole('button', { name: '+1 Day' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/can't reach/i)
  })
})

describe('cold starts', () => {
  it('shows the waking banner only while a slow request is running', async () => {
    let respond
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise((resolve) => (respond = resolve)))
    render(<WakingBanner />)

    const pending = request('/x')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(await screen.findByRole('status', {}, { timeout: 4000 })).toHaveTextContent(/it sleeps when idle/i)

    respond(new Response('{}'))
    await pending
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('serves guests real snapshot data without calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const [stocks, movers] = await Promise.all([getStocks(), getMarketMovers()])

    expect(stocks.length).toBeGreaterThan(400)
    expect(stocks.every((stock) => stock.ticker && stock.name)).toBe(true)
    expect(movers.gainers.length).toBeGreaterThan(0)
    expect(movers.losers[0].sparkline.length).toBeGreaterThan(1)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('DemoTour', () => {
  function TourHarness({ navigate, onExit }) {
    const [step, setStep] = useState(0)
    return <DemoTour stepIndex={step} onStep={setStep} onExit={onExit} navigate={navigate} />
  }

  it('walks a guest through each page and ends on About', async () => {
    const user = userEvent.setup()
    const navigate = vi.fn()
    const onExit = vi.fn()
    render(
      <AuthProvider>
        <TourHarness navigate={navigate} onExit={onExit} />
      </AuthProvider>
    )

    for (let clicks = 0; clicks < 4; clicks += 1) await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(navigate.mock.calls.map(([page]) => page)).toEqual(['home', 'top', 'analysis', 'login', 'about'])
    expect(screen.getByRole('dialog')).toHaveTextContent(/learn more about me and the motivation/i)
    await user.click(screen.getByRole('button', { name: 'Finish' }))
    expect(onExit).toHaveBeenCalled()
  })
})
