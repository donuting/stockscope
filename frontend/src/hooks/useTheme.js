import { useCallback, useEffect, useState } from 'react'

// Light ("warm stone") is the default; dark is opt-in and remembered per browser.
// public/theme-init.js applies a saved choice before first paint, with the same key.
export const THEME_STORAGE_KEY = 'stockscope-theme'

const readSavedTheme = () => {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(readSavedTheme)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.dataset.theme = 'dark'
    } else {
      delete root.dataset.theme
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage blocked: the switch still works for this visit.
    }
  }, [theme])

  return { theme, toggleTheme }
}
