/**
 * Who's logged in and their simulated date, which the navbar advances and every
 * priced page reads. Mirrored to localStorage so a refresh keeps the session and
 * other tabs follow it. Actions throw on failure, so the form or control that
 * called one shows the message.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUserRequest, loginRequest, registerRequest } from '../services/authApi'
import { subscribeToRejectedToken } from '../services/httpClient'
import { advanceSimDay, placeOrder, resetSimulation as resetSimulationRequest } from '../services/stockApi'
import { toApiDate } from '../utils/formatters'
import { AuthContext } from './AuthContextInstance'

const AUTH_STORAGE_KEY = 'stockscope_auth'
const EMPTY_SESSION = { token: null, user: null }
// The API's answer to an order priced on a date the account has since left.
const STALE_SIM_DATE_STATUS = 409

function readStoredSession() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)) ?? EMPTY_SESSION
  } catch {
    return EMPTY_SESSION
  }
}

export function AuthProvider({ children }) {
  const [{ token, user }, setSession] = useState(readStoredSession)

  useEffect(() => {
    if (token && user) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token, user }))
    else localStorage.removeItem(AUTH_STORAGE_KEY)
  }, [token, user])

  // Another tab logged in or out, traded, or moved the simulated date.
  useEffect(() => {
    const followOtherTab = (event) => event.key === AUTH_STORAGE_KEY && setSession(readStoredSession())
    window.addEventListener('storage', followOtherTab)
    return () => window.removeEventListener('storage', followOtherTab)
  }, [])

  // The API refused this session's token (expired, or the account is gone), on any request.
  useEffect(
    () =>
      subscribeToRejectedToken((rejectedToken) =>
        setSession((current) => (current.token === rejectedToken ? EMPTY_SESSION : current))
      ),
    []
  )

  // Re-fetches the user on load and whenever `userRefreshes` is bumped, since the cached
  // copy goes stale when another device trades or moves the date.
  const [userRefreshes, setUserRefreshes] = useState(0)
  useEffect(() => {
    if (!token) return
    getCurrentUserRequest(token)
      .then((result) => setSession((current) => (current.token === token ? { ...current, user: result.user } : current)))
      .catch((error) => console.warn('Could not refresh the current user, keeping the cached one:', error))
  }, [token, userRefreshes])

  const login = useCallback(async (username, password) => {
    setSession(await loginRequest(username, password))
  }, [])

  const register = useCallback(async (username, email, password, startDate) => {
    setSession(await registerRequest(username, email, password, startDate))
  }, [])

  const logout = useCallback(() => setSession(EMPTY_SESSION), [])

  /** Returns the result, since `atEnd` is a state the UI reports rather than a failure. */
  const advanceDay = useCallback(
    async (days = 1) => {
      const result = await advanceSimDay(token, days)
      if (!result.atEnd) {
        setSession((current) => ({ ...current, user: { ...current.user, simDate: result.simDate } }))
      }
      return result
    },
    [token]
  )

  const resetSimulation = useCallback(
    async (startDate) => {
      const result = await resetSimulationRequest(token, startDate)
      setSession((current) => ({ ...current, user: result.user }))
    },
    [token]
  )

  /**
   * Places a 'buy' or 'sell' priced at the date this tab is showing. If the account has
   * moved to another date since, the API refuses it and the user is re-fetched, which
   * reprices every page before they try again.
   */
  const trade = useCallback(
    async (side, ticker, quantity) => {
      try {
        const result = await placeOrder(token, side, { ticker, quantity, simDate: toApiDate(user.simDate) })
        setSession((current) => ({ ...current, user: result.user }))
        return result
      } catch (error) {
        if (error.status === STALE_SIM_DATE_STATUS) setUserRefreshes((count) => count + 1)
        throw error
      }
    },
    [token, user]
  )

  const value = useMemo(
    () => ({ token, user, isAuthenticated: Boolean(token), login, register, logout, advanceDay, resetSimulation, trade }),
    [token, user, login, register, logout, advanceDay, resetSimulation, trade]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
