import { useEffect, useState } from 'react'

// Distinct from any real key, including null.
const NOT_LOADED = Symbol('not-loaded')

/**
 * Fetches read-only data whenever `key` changes; a null key skips fetching. `key` must be
 * a primitive covering the request's inputs, so fold in a counter to force a refetch.
 * `loading` is derived from the keys, which avoids a setState in the effect body.
 */
export function useAsyncData(key, fetcher) {
  const [state, setState] = useState({ key: NOT_LOADED, data: null, error: '' })

  useEffect(() => {
    if (key == null) return

    let ignore = false

    fetcher()
      .then((data) => {
        if (!ignore) {
          setState({ key, data, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setState({ key, data: null, error: requestError?.message || 'Something went wrong' })
        }
      })

    return () => {
      ignore = true
    }
    // `fetcher` is a fresh closure every render; `key` alone decides when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return {
    data: state.data,
    error: state.error,
    loading: key != null && state.key !== key,
  }
}
