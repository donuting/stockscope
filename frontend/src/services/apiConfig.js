export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

// Shared by authApi.js and stockApi.js so every request fails with the
// same message shape, whether the backend sent a single `error` string
// or a Zod-style `details` array.
export async function parseErrorMessage(response) {
  const body = await response.json().catch(() => ({}))
  return body?.details?.join?.(', ') || body?.error || `Request failed (${response.status})`
}
