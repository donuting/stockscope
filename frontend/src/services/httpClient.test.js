import { afterEach, describe, expect, it, vi } from 'vitest'
import { NETWORK_ERROR_STATUS, request, toApiDate } from './httpClient'

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('request', () => {
  it('sends JSON with the bearer token and returns the parsed body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await request('/trade/buy', {
      method: 'POST',
      token: 'abc',
      body: { ticker: 'AAPL', quantity: 1 },
    })

    expect(result).toEqual({ ok: true })
    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer abc' })
    expect(init.body).toBe('{"ticker":"AAPL","quantity":1}')
  })

  it('drops null query params and encodes the rest', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]))
    vi.stubGlobal('fetch', fetchMock)

    await request('/stocks', { params: { asOf: undefined, q: 'a&b' } })

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/stocks\?q=a%26b$/)
  })

  it('surfaces the API error message and status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Nope' }, 409)))

    await expect(request('/x')).rejects.toMatchObject({ message: 'Nope', status: 409 })
  })

  it('prefers field-level details when the API sends them', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ error: 'Invalid', details: ['a is bad', 'b is bad'] }, 400))
    )

    await expect(request('/x')).rejects.toThrow('a is bad, b is bad')
  })

  it('turns an unreachable server into a readable error with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(request('/x')).rejects.toMatchObject({
      status: NETWORK_ERROR_STATUS,
      message: expect.stringMatching(/can't reach/i),
    })
  })

  it('reports a timeout separately', async () => {
    const timeout = new DOMException('signal timed out', 'TimeoutError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeout))

    await expect(request('/x')).rejects.toThrow(/took too long/i)
  })

  it('handles a non-JSON success body without a raw SyntaxError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>proxy page</html>')))

    await expect(request('/x')).rejects.toThrow(/unexpected response/i)
  })
})

it('narrows dates to YYYY-MM-DD', () => {
  expect(toApiDate('2020-01-02T00:00:00.000Z')).toBe('2020-01-02')
})
