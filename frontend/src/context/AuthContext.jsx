import { useCallback, useEffect, useState } from 'react'
import { getCurrentUserRequest, loginRequest, registerRequest } from '../services/authApi'
import { advanceSimDay, resetSimulation as resetSimulationRequest } from '../services/stockApi'
import { AuthContext } from './AuthContextInstance'

const AUTH_STORAGE_KEY = 'stockscope_auth'

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    return raw ? JSON.parse(raw) : { token: null, user: null }
  } catch {
    return { token: null, user: null }
  }
}

export function AuthProvider({ children }) {
  // token and user are kept as one object, not two separate state
  // variables — they're always written together, so there's no way
  // for them to drift out of sync with each other.
  const [{ token, user }, setAuth] = useState(readStoredAuth)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (token && user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token, user }))
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    }
  }, [token, user])

  // Runs once on mount only — not on every token change. A fresh
  // login/register already returns the authoritative user in its own
  // response, so re-fetching right after would just be a wasted round
  // trip. This specifically targets the case where this tab mounted with
  // a session it already had cached in localStorage, which may be stale
  // relative to whatever other tabs have done since (e.g. Next Day).
  //
  // Matches the backend's actual auth contract: the `authenticate`
  // middleware rejects a missing/invalid/expired token with 401 before
  // the route handler ever runs, and `getUserOrThrow` reports a valid
  // token whose user row no longer exists as 404. Both are clean signals
  // to log out. Anything else (network error, 5xx) is a transient
  // problem, not a verdict on the session — keep the cached user so a
  // blip doesn't boot someone out of their own account.
  useEffect(() => {
    const initialToken = token

    if (!initialToken) return

    let cancelled = false

    getCurrentUserRequest(initialToken)
      .then((result) => {
        if (cancelled) return
        setAuth((previous) => (previous.token === initialToken ? { ...previous, user: result.user } : previous))
      })
      .catch((error) => {
        if (cancelled) return
        if (error?.status === 401 || error?.status === 404) {
          setAuth({ token: null, user: null })
        } else {
          console.warn('Could not refresh current user on mount, keeping cached session:', error)
        }
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally mount-only, see comment above
  }, [])

  const login = useCallback(async (username, password) => {
    setAuthError('')
    try {
      const result = await loginRequest(username, password)
      setAuth({ token: result.token, user: result.user })
      return true
    } catch (error) {
      setAuthError(error.message || 'Login failed')
      return false
    }
  }, [])

  const register = useCallback(async (username, email, password, startDate) => {
    setAuthError('')
    try {
      const result = await registerRequest(username, email, password, startDate)
      setAuth({ token: result.token, user: result.user })
      return true
    } catch (error) {
      setAuthError(error.message || 'Registration failed')
      return false
    }
  }, [])

  const logout = useCallback(() => {
    setAuth({ token: null, user: null })
  }, [])

  // Advances simDate on the backend, then updates the shared user object
  // so anything reading user.simDate (Navbar, Portfolio) re-renders with
  // the new date automatically — no manual refetching wired between them.
  const advanceDay = useCallback(async (days = 1) => {
    setAuthError('')
    try {
      const result = await advanceSimDay(token, days)

      if (!result.atEnd) {
        setAuth((previous) => ({
          ...previous,
          user: { ...previous.user, simDate: result.simDate },
        }))
      }

      return result
    } catch (error) {
      setAuthError(error.message || 'Failed to advance day')
      return null
    }
  }, [token])

  const resetSimulation = useCallback(async (startDate) => {
    setAuthError('')
    try {
      const result = await resetSimulationRequest(token, startDate)
      setAuth((previous) => ({ ...previous, user: result.user }))
      return true
    } catch (error) {
      setAuthError(error.message || 'Failed to reset simulation')
      return false
    }
  }, [token])

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token),
    authError,
    login,
    register,
    logout,
    advanceDay,
    resetSimulation,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}