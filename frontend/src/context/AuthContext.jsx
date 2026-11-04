/**
 * Who's logged in and their simulated date, which the navbar advances and every
 * priced page reads. Mirrored to localStorage so a refresh keeps the session.
 * Actions throw on failure, so the form or control that called one shows the message.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUserRequest, loginRequest, registerRequest } from '../services/authApi'
import { advanceSimDay, resetSimulation as resetSimulationRequest } from '../services/stockApi'
import { AuthContext } from './AuthContextInstance'

const AUTH_STORAGE_KEY = 'stockscope_auth'
const EMPTY_SESSION = { token: null, user: null }

// The token is bad or its user is gone. Anything else (network, 5xx) says nothing about the session.
const SESSION_INVALID_STATUSES = new Set([401, 404])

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

  // Mount only: another tab may have advanced the date since this session was cached,
  // whereas a fresh login already returns the authoritative user.
  useEffect(() => {
    if (!token) return

    let cancelled = false
    const updateIfCurrent = (update) => {
      if (!cancelled) setSession((previous) => (previous.token === token ? update(previous) : previous))
    }

    getCurrentUserRequest(token)
      .then((result) => updateIfCurrent((previous) => ({ ...previous, user: result.user })))
      .catch((error) => {
        if (SESSION_INVALID_STATUSES.has(error?.status)) updateIfCurrent(() => EMPTY_SESSION)
        else console.warn('Could not refresh the current user, keeping the cached session:', error)
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
        setSession((previous) => ({ ...previous, user: { ...previous.user, simDate: result.simDate } }))
      }
      return result
    },
    [token]
  )

  const resetSimulation = useCallback(
    async (startDate) => {
      const result = await resetSimulationRequest(token, startDate)
      setSession((previous) => ({ ...previous, user: result.user }))
    },
    [token]
  )

  const value = useMemo(
    () => ({ token, user, isAuthenticated: Boolean(token), login, register, logout, advanceDay, resetSimulation }),
    [token, user, login, register, logout, advanceDay, resetSimulation]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
