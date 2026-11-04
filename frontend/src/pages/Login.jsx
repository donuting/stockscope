/** Combined log in / create account form, since the two share most of their fields. */
import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { SIM_MAX_DATE, SIM_MIN_DATE } from '../utils/constants'
import PageContainer from '../components/layout/PageContainer'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import StatusMessage from '../components/ui/StatusMessage'
import TextInput from '../components/ui/TextInput'

// These mirror the backend's validators/authValidator.js for quick feedback, and apply
// only when registering, so accounts that predate a rule can still sign in.
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 72
const MIN_USERNAME_LENGTH = 3
const MAX_USERNAME_LENGTH = 32
const USERNAME_PATTERN = '[A-Za-z0-9_.\\-]+'
const MAX_EMAIL_LENGTH = 254

// How long a request runs before we explain that the free-tier server may be asleep.
const WAKE_NOTICE_DELAY_MS = 3000

export default function Login({ navigate }) {
  const { login, register } = useAuth()
  const [isRegistering, setIsRegistering] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [startDate, setStartDate] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [waking, setWaking] = useState(false)
  const [error, setError] = useState('')

  const title = isRegistering ? 'Create Account' : 'Log In'

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    const wakeTimer = setTimeout(() => setWaking(true), WAKE_NOTICE_DELAY_MS)

    try {
      await (isRegistering ? register(username, email, password, startDate) : login(username, password))
      navigate('portfolio')
    } catch (requestError) {
      setError(requestError.message || `${title} failed`)
    } finally {
      clearTimeout(wakeTimer)
      setWaking(false)
      setSubmitting(false)
    }
  }

  const toggleMode = () => {
    setError('')
    setIsRegistering((current) => !current)
  }

  return (
    <PageContainer size="narrow">
      <Card radius="xl" padding="none" className="mx-auto mt-8 max-w-md p-8">
        <h2 className="text-2xl font-bold text-slate-50">{title}</h2>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <TextInput
            id="username"
            label="Username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            {...(isRegistering && {
              minLength: MIN_USERNAME_LENGTH,
              maxLength: MAX_USERNAME_LENGTH,
              pattern: USERNAME_PATTERN,
              hint: `${MIN_USERNAME_LENGTH}-${MAX_USERNAME_LENGTH} characters: letters, digits, _ . -`,
            })}
          />
          {isRegistering && (
            <TextInput
              id="email"
              type="email"
              label="Email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={MAX_EMAIL_LENGTH}
            />
          )}
          <TextInput
            id="password"
            type="password"
            label="Password"
            autoComplete={isRegistering ? 'new-password' : 'current-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={isRegistering ? MIN_PASSWORD_LENGTH : undefined}
            maxLength={isRegistering ? MAX_PASSWORD_LENGTH : undefined}
          />
          {isRegistering && (
            <TextInput
              id="startDate"
              type="date"
              label="Starting date (optional)"
              hint={`Leave blank to start on ${SIM_MIN_DATE}. If you pick a weekend or holiday, you'll be moved to the next trading day.`}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              min={SIM_MIN_DATE}
              max={SIM_MAX_DATE}
            />
          )}
          <StatusMessage tone="error" className="text-sm">
            {error}
          </StatusMessage>
          <StatusMessage tone="loading" className="text-sm">
            {waking &&
              'Waking up the server. It sleeps when idle, so the first request after a while can take up to a minute. Hang tight.'}
          </StatusMessage>
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            loadingLabel={waking ? 'Waking up the server…' : 'Please wait…'}
            className="font-semibold"
          >
            {title}
          </Button>
        </form>
        <button
          type="button"
          onClick={toggleMode}
          className="mt-4 text-sm text-slate-400 transition-colors hover:text-crypto-green"
        >
          {isRegistering ? 'Already have an account? Log in' : "Don't have an account? Register"}
        </button>
      </Card>
    </PageContainer>
  )
}
