/** The fetch wrapper every API call goes through. Failures throw an Error carrying a `status`. */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

// A cold start can take about a minute for the API host to wake, then the database after it.
const REQUEST_TIMEOUT_MS = 120_000
const RETRY_DELAY_MS = 3000
const WAKE_NOTICE_DELAY_MS = 3000

// What a waking API host or database answers with. 503 is the API's own "database unavailable".
const RETRYABLE_STATUSES = new Set([502, 503, 504])
const UNAUTHORIZED_STATUS = 401

// No response arrived at all. This says nothing about the session, so a dropped
// connection never logs anyone out.
export const NETWORK_ERROR_STATUS = 0

const createRequestError = (message, status, cause) => Object.assign(new Error(message, { cause }), { status })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const createListeners = () => {
  const listeners = new Set()
  const subscribe = (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }
  return [subscribe, (...args) => listeners.forEach((listener) => listener(...args))]
}

let slowRequestCount = 0
const [subscribeToServerWaking, notifyServerWaking] = createListeners()
const [subscribeToRejectedToken, notifyRejectedToken] = createListeners()

export const isServerWaking = () => slowRequestCount > 0
/** `subscribeToRejectedToken` listeners get the token the API just refused, wherever the 401 surfaced. */
export { subscribeToServerWaking, subscribeToRejectedToken }

const changeSlowRequestCount = (delta) => {
  slowRequestCount += delta
  notifyServerWaking()
}

/** Reports the request as slow once it passes the delay. Returns the function that ends tracking. */
function trackSlowRequest() {
  let reported = false
  const timer = setTimeout(() => {
    reported = true
    changeSlowRequestCount(1)
  }, WAKE_NOTICE_DELAY_MS)

  return () => {
    clearTimeout(timer)
    if (reported) changeSlowRequestCount(-1)
  }
}

async function parseErrorMessage(response) {
  const body = await response.json().catch(() => ({}))
  return body?.details?.join?.(', ') || body?.error || `Request failed (${response.status})`
}

function buildQueryString(params = {}) {
  const definedParams = Object.entries(params).filter(([, value]) => value != null)
  const query = new URLSearchParams(definedParams).toString()
  return query && `?${query}`
}

/**
 * Only reads retry. A write that fails may still have been applied, so repeating it could
 * place the same order twice; the user sees the error and decides. Offline, nothing retries.
 */
const shouldRetry = (method, response, failure) => {
  if (method !== 'GET') return false
  return failure ? failure.name !== 'TimeoutError' && navigator.onLine : RETRYABLE_STATUSES.has(response.status)
}

async function fetchUntilDeadline(url, init) {
  const deadline = Date.now() + REQUEST_TIMEOUT_MS

  for (;;) {
    const remaining = Math.max(deadline - Date.now(), 1)
    const signal = AbortSignal.timeout(remaining)
    const [response, failure] = await fetch(url, { ...init, signal }).then(
      (result) => [result],
      (error) => [undefined, error]
    )

    if (remaining <= RETRY_DELAY_MS || !shouldRetry(init.method, response, failure)) {
      if (failure) throw failure
      return response
    }
    await sleep(RETRY_DELAY_MS)
  }
}

/**
 * Sends a JSON request to a path under the API base URL and returns the parsed body.
 * `background` requests don't trigger the waking notice, for data the page can do without.
 */
export async function request(path, { method = 'GET', token, body, params, background = false } = {}) {
  const stopTracking = background ? () => {} : trackSlowRequest()
  let response

  try {
    response = await fetchUntilDeadline(`${API_BASE_URL}${path}${buildQueryString(params)}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (cause) {
    const message =
      cause?.name === 'TimeoutError'
        ? 'The server took too long to respond. Please try again.'
        : "Can't reach the StockScope server. Check your connection and try again."
    throw createRequestError(message, NETWORK_ERROR_STATUS, cause)
  } finally {
    stopTracking()
  }

  if (token && response.status === UNAUTHORIZED_STATUS) notifyRejectedToken(token)
  if (!response.ok) throw createRequestError(await parseErrorMessage(response), response.status)

  // A proxy in front of the API can answer 2xx with an HTML page.
  return response.json().catch((cause) => {
    throw createRequestError('The server sent an unexpected response.', response.status, cause)
  })
}
