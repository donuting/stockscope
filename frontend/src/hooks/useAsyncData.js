import { useEffect, useState } from 'react'

const NOT_LOADED = Symbol('not-loaded')

/**
 * Runs `fetcher` whenever `key` changes and exposes { data, error, loading }.
 *
 * `key` should be a primitive that changes exactly when the fetch's real
 * inputs change (e.g. a ticker, or `${ticker}|${range}|${simDate}`). To
 * force a refetch without any of those inputs changing — e.g. after a
 * trade — fold a counter into the key: `${simDate}|${reloadNonce}`.
 *
 * `loading` is derived by comparing the key of the last *completed*
 * request against the current key, rather than tracked as its own piece
 * of state. That means nothing ever calls setState synchronously inside
 * the effect body (every update happens inside the fetcher's own
 * .then/.catch) — which is what react-hooks/set-state-in-effect flags,
 * and what causes the extra just-to-flip-a-flag render that pattern
 * produces.
 *
 * Pass `null`/`undefined` as `key` to skip fetching entirely (e.g.
 * nothing selected yet) — `loading` and `error` both stay falsy then.
 */
export function useAsyncData(key, fetcher) {
  const [state, setState] = useState({ key: NOT_LOADED, data: null, error: '' })

  useEffect(() => {
    if (key == null) {
      return
    }

    let ignore = false

    fetcher()
      .then((data) => {
        if (!ignore) setState({ key, data, error: '' })
      })
      .catch((requestError) => {
        if (!ignore) setState({ key, data: null, error: requestError?.message || 'Something went wrong' })
      })

    return () => {
      ignore = true
    }
    // fetcher is a fresh closure every render by design (it captures
    // whatever it needs); re-running is intentionally keyed on `key` alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return {
    data: state.data,
    error: state.error,
    loading: key != null && state.key !== key,
  }
}
