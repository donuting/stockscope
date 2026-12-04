import { useCallback, useState } from 'react'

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

const applyTheme = (theme) => {
  if (theme === 'dark') {
    document.documentElement.dataset.theme = 'dark'
  } else {
    delete document.documentElement.dataset.theme
  }
}

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = readSavedTheme()
    applyTheme(saved)
    return saved
  })

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      applyTheme(next)
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        // Storage blocked: the switch still works for this visit.
      }
      return next
    })
  }, [])

  return { theme, toggleTheme }
}
