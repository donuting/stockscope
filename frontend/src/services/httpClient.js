/** The fetch wrapper every API call goes through. Failures throw an Error carrying a `status`. */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

// A cold start wakes Render (about 60s) and then the database (about 50s), one after the other.
const REQUEST_TIMEOUT_MS = 120_000
const RETRY_DELAY_MS = 3000
const WAKE_NOTICE_DELAY_MS = 3000

// The API's "database unavailable" response. Nothing was written, so any method can retry it.
const DATABASE_UNAVAILABLE_STATUS = 503
const RETRYABLE_GET_STATUSES = new Set([502, DATABASE_UNAVAILABLE_STATUS, 504])

// No response arrived at all. AuthContext doesn't treat this as a bad session, so a dropped
// connection never logs anyone out.
export const NETWORK_ERROR_STATUS = 0

const createRequestError = (message, status, cause) => Object.assign(new Error(message, { cause }), { status })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let slowRequestCount = 0
const wakeListeners = new Set()

const changeSlowRequestCount = (delta) => {
  slowRequestCount += delta
  wakeListeners.forEach((listener) => listener())
}

export const isServerWaking = () => slowRequestCount > 0
export const subscribeToServerWaking = (listener) => {
  wakeListeners.add(listener)
  return () => wakeListeners.delete(listener)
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

/** The API keys historical data on calendar dates. */
export const toApiDate = (value) => new Date(value).toISOString().slice(0, 10)

function buildQueryString(params = {}) {
  const definedParams = Object.entries(params).filter(([, value]) => value != null)
  const query = new URLSearchParams(definedParams).toString()
  return query && `?${query}`
}

const shouldRetry = (method, response, failure) => {
  if (method !== 'GET') return response?.status === DATABASE_UNAVAILABLE_STATUS
  return failure ? failure.name !== 'TimeoutError' : RETRYABLE_GET_STATUSES.has(response.status)
}

/** Retries while the backend wakes. Writes retry only when the API confirms nothing happened. */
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

  if (!response.ok) throw createRequestError(await parseErrorMessage(response), response.status)

  // A proxy in front of the API can answer 2xx with an HTML page.
  return response.json().catch((cause) => {
    throw createRequestError('The server sent an unexpected response.', response.status, cause)
  })
}
