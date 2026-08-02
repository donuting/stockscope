const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!rawApiBaseUrl?.trim()) {
	throw new Error(
		'Missing VITE_API_BASE_URL. No localhost fallback is provided. Set it in your frontend environment (e.g. .env) before building/running.'
	)
}

const API_BASE_URL = rawApiBaseUrl.trim()

async function parseErrorMessage(response) {
	const body = await response.json().catch(() => ({}))
	return body?.details?.join?.(', ') || body?.error || `Request failed (${response.status})`
}

export async function registerRequest(username, email, password, startDate) {
	const response = await fetch(`${API_BASE_URL}/auth/register`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ username, email, password, startDate: startDate || undefined })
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
		body: JSON.stringify({ username, password })
	})

	if (!response.ok) {
		throw new Error(await parseErrorMessage(response))
	}

	return response.json()
}