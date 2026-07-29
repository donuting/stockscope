import { useCallback, useEffect, useState } from 'react'

const VALID_PAGES = ['home', 'top', 'analysis', 'about', 'login', 'portfolio']

function readPageFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return VALID_PAGES.includes(hash) ? hash : 'home'
}

/**
 * Syncs "current page" with the URL hash so refresh, back/forward,
 * and shareable links all work — without pulling in a router library.
 *
 * Returns [currentPage, navigate], matching the shape App.jsx already
 * passed down as [currentPage, setCurrentPage].
 */
export function useHashRoute() {
  const [currentPage, setCurrentPage] = useState(readPageFromHash)

  useEffect(() => {
    const handleHashChange = () => setCurrentPage(readPageFromHash())
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const navigate = useCallback((page) => {
    if (!VALID_PAGES.includes(page)) return
    window.location.hash = `/${page}`
  }, [])

  return [currentPage, navigate]
}
