import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import PageContainer from '../components/layout/PageContainer'

const inputClasses =
  'mt-1 w-full rounded-md border border-slate-700 bg-bg-dark px-3 py-2 text-slate-50 focus:border-crypto-green focus:outline-none'

// Must match SIMULATOR_START_DATE / SIMULATOR_END_DATE in the backend's
// src/data/simulatorConfig.js — kept as plain strings here since the
// frontend and backend are separate projects with no shared import.
const SIM_MIN_DATE = '2015-01-02'
const SIM_MAX_DATE = '2025-12-31'

export default function Login({ navigate }) {
  const { login, register, authError } = useAuth()
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [startDate, setStartDate] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)

    const success =
      mode === 'login' ? await login(username, password) : await register(username, email, password, startDate)

    setSubmitting(false)

    if (success) {
      navigate('portfolio')
    }
  }

  return (
    <PageContainer size="narrow">
      <div className="mx-auto mt-8 max-w-md rounded-xl border border-bg-card bg-bg-card p-8">
        <h2 className="text-2xl font-bold text-slate-50">
          {mode === 'login' ? 'Log In' : 'Create Account'}
        </h2>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-slate-300">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              className={inputClasses}
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-300">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className={inputClasses}
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-300">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={mode === 'register' ? 8 : undefined}
              className={inputClasses}
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-slate-300">
                Starting date <span className="text-slate-500">(optional)</span>
              </label>
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                min={SIM_MIN_DATE}
                max={SIM_MAX_DATE}
                className={inputClasses}
              />
              <p className="mt-1 text-xs text-slate-500">
                Leave blank to start on {SIM_MIN_DATE}. If you pick a weekend or holiday, you'll be moved
                to the next trading day.
              </p>
            </div>
          )}

          {authError && <p className="text-sm text-crypto-red">{authError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-crypto-green px-4 py-2 font-semibold text-bg-dark transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Please wait…' : mode === 'login' ? 'Log In' : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          className="mt-4 text-sm text-slate-400 hover:text-crypto-green"
        >
          {mode === 'login' ? "Don't have an account? Register" : 'Already have an account? Log in'}
        </button>
      </div>
    </PageContainer>
  )
}