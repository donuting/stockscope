/** The fetch wrapper every API call goes through. Failures throw an Error carrying a `status`. */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'
const REQUEST_TIMEOUT_MS = 20_000

// No response arrived at all. AuthContext doesn't treat this as a bad session, so a dropped
// connection never logs anyone out.
export const NETWORK_ERROR_STATUS = 0

const createRequestError = (message, status, cause) => Object.assign(new Error(message, { cause }), { status })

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

/** Sends a JSON request to a path under the API base URL and returns the parsed body. */
export async function request(path, { method = 'GET', token, body, params } = {}) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}${buildQueryString(params)}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (cause) {
    const message =
      cause?.name === 'TimeoutError'
        ? 'The server took too long to respond. Please try again.'
        : "Can't reach the StockScope server. Check your connection and try again."
    throw createRequestError(message, NETWORK_ERROR_STATUS, cause)
  }

  if (!response.ok) throw createRequestError(await parseErrorMessage(response), response.status)

  // A proxy in front of the API can answer 2xx with an HTML page.
  return response.json().catch((cause) => {
    throw createRequestError('The server sent an unexpected response.', response.status, cause)
  })
}
