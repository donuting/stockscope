import { request } from './httpClient'

// A blank startDate is sent as undefined, so the backend applies its default.
export const registerRequest = (username, email, password, startDate) =>
  request('/auth/register', {
    method: 'POST',
    body: { username, email, password, startDate: startDate || undefined },
  })

export const loginRequest = (username, password) =>
  request('/auth/login', { method: 'POST', body: { username, password } })

export const getCurrentUserRequest = (token) => request('/auth/me', { token })
