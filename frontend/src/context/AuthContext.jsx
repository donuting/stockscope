import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { loginRequest, registerRequest } from '../services/authApi'
import { advanceSimDay, resetSimulation as resetSimulationRequest } from '../services/stockApi'

const AuthContext = createContext(null)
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

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}