import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_ROUTE_ID, isValidRouteId } from '../routes'

function readPageFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return isValidRouteId(hash) ? hash : DEFAULT_ROUTE_ID
}

export function useHashRoute() {
  const [currentPage, setCurrentPage] = useState(readPageFromHash)

  useEffect(() => {
    const handleHashChange = () => setCurrentPage(readPageFromHash())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  // Only writes the hash: the listener above updates state, so clicks and Back behave alike.
  const navigate = useCallback((page) => {
    if (!isValidRouteId(page)) return

    window.location.hash = `/${page}`
  }, [])

  return [currentPage, navigate]
}
