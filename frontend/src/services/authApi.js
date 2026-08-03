import { API_BASE_URL, parseErrorMessage } from './apiConfig'

export async function registerRequest(username, email, password, startDate) {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password, startDate: startDate || undefined }),
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }

  return response.json()
}

export async function loginRequest(username, password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response))
  }

  return response.json()
}

// Re-fetches the authoritative user (including simDate) from the backend.
// Used on mount so a tab that was opened/reopened with a cached
// localStorage session picks up whatever another tab already did,
// instead of trusting the stale copy indefinitely. Throws on a bad/expired
// token so the caller can log the tab out rather than leave a broken
// session sitting around.
export async function getCurrentUserRequest(token) {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!response.ok) {
    const error = new Error(await parseErrorMessage(response))
    error.status = response.status
    throw error
  }

  return response.json()
}
