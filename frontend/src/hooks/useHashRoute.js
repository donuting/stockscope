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

  // Sets state as well as the hash: hashchange fires too late to stop the old page reacting
  // to the same update, as Portfolio would by redirecting to login on logout.
  const navigate = useCallback((page) => {
    if (!isValidRouteId(page)) return

    window.location.hash = `/${page}`
    setCurrentPage(page)
  }, [])

  return [currentPage, navigate]
}
