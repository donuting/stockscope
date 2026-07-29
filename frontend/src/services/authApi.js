const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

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