import { afterEach, describe, expect, it, vi } from 'vitest'
import { isServerWaking, NETWORK_ERROR_STATUS, request, subscribeToRejectedToken } from './httpClient'

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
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

    await expect(request('/x', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: NETWORK_ERROR_STATUS,
      message: expect.stringMatching(/can't reach/i),
    })
  })

  it('reports a timeout separately', async () => {
    const timeout = new DOMException('signal timed out', 'TimeoutError')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeout))

    await expect(request('/x')).rejects.toThrow(/took too long/i)
  })

  it('retries a read through a network failure and proxy error while the server wakes', async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('', { status: 502 }))
      .mockResolvedValue(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    const pending = request('/x')
    await vi.advanceTimersByTimeAsync(6000)

    await expect(pending).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('gives up on retries at the deadline with a readable error', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const assertion = expect(request('/x')).rejects.toThrow(/can't reach/i)
    await vi.advanceTimersByTimeAsync(121_000)
    await assertion
  })

  it('never repeats a write, which may already have been applied', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: 'waking' }, 503))
    vi.stubGlobal('fetch', fetchMock)

    await expect(request('/trade/buy', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 503 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fails straight away when the browser is offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(request('/x')).rejects.toThrow(/can't reach/i)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('reports a token the API refused, but not a failed login', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Invalid or expired token' }, 401)))
    const onRejected = vi.fn()
    const unsubscribe = subscribeToRejectedToken(onRejected)

    await expect(request('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 401 })
    expect(onRejected).not.toHaveBeenCalled()

    await expect(request('/portfolio', { token: 'abc' })).rejects.toMatchObject({ status: 401 })
    expect(onRejected).toHaveBeenCalledWith('abc')
    unsubscribe()
  })

  it('reports waking after a few seconds, unless the request is in the background', async () => {
    vi.useFakeTimers()
    let respond
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => (respond = resolve))))

    const pending = request('/x')
    expect(isServerWaking()).toBe(false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(isServerWaking()).toBe(true)

    respond(jsonResponse({ ok: true }))
    await pending
    expect(isServerWaking()).toBe(false)

    const background = request('/x', { background: true })
    await vi.advanceTimersByTimeAsync(3000)
    expect(isServerWaking()).toBe(false)
    respond(jsonResponse({ ok: true }))
    await background
  })

  it('handles a non-JSON success body without a raw SyntaxError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>proxy page</html>')))

    await expect(request('/x')).rejects.toThrow(/unexpected response/i)
  })
})
