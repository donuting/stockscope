/** Combined log in / create account form, since the two share most of their fields. */
import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useServerWaking } from '../hooks/useServerWaking'
import {
  EMAIL_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SIM_MAX_DATE,
  SIM_MIN_DATE,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '../utils/constants'
import LogoMark from '../components/layout/LogoMark'
import PageContainer from '../components/layout/PageContainer'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import StatusMessage from '../components/ui/StatusMessage'
import TextInput from '../components/ui/TextInput'

// The length and pattern rules give quick feedback and apply only when registering, so
// accounts that predate a rule can still sign in. The backend has the final say, including
// on the password's upper limit, which it counts in bytes.
const USERNAME_PATTERN = '[A-Za-z0-9_.\\-]+'

export default function Login({ navigate }) {
  const { login, register } = useAuth()
  const [isRegistering, setIsRegistering] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [startDate, setStartDate] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const waking = useServerWaking()
  const [error, setError] = useState('')

  const title = isRegistering ? 'Create Account' : 'Log In'

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await (isRegistering ? register(username, email, password, startDate) : login(username, password))
      navigate('portfolio')
    } catch (requestError) {
      setError(requestError.message || `${title} failed`)
    } finally {
      setSubmitting(false)
    }
  }

  const toggleMode = () => {
    setError('')
    setIsRegistering((current) => !current)
  }

  return (
    <PageContainer size="narrow">
      <Card radius="xl" padding="none" elevated className="mx-auto mt-6 max-w-sm p-6 sm:p-8">
        <LogoMark className="h-8 w-8" />
        <h1 className="mt-5 text-xl font-semibold text-ink">{title}</h1>
        <p className="mt-1 text-sm text-ink-subtle">
          {isRegistering ? 'Pick a start date and get simulated cash to trade with.' : 'Welcome back. Pick up where you left off.'}
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <TextInput
            id="username"
            label="Username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            {...(isRegistering && {
              minLength: USERNAME_MIN_LENGTH,
              maxLength: USERNAME_MAX_LENGTH,
              pattern: USERNAME_PATTERN,
              hint: `${USERNAME_MIN_LENGTH}-${USERNAME_MAX_LENGTH} characters: letters, digits, _ . -`,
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
              maxLength={EMAIL_MAX_LENGTH}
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
            minLength={isRegistering ? PASSWORD_MIN_LENGTH : undefined}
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
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            loadingLabel={waking ? 'Waking up the server…' : 'Please wait…'}
            className="mt-2"
          >
            {title}
          </Button>
        </form>
        <button
          type="button"
          onClick={toggleMode}
          className="mt-5 w-full rounded-md text-center text-sm text-ink-subtle transition-colors hover:text-ink"
        >
          {isRegistering ? 'Already have an account? Log in' : "Don't have an account? Register"}
        </button>
      </Card>
    </PageContainer>
  )
}
