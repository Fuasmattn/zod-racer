import { useCallback, useEffect, useState } from 'react'
import type { ThemeName } from './editor/theme'
import { loadTheme, saveTheme } from './game/persistence'

/**
 * Light is the default, because light-first is what makes this read as a
 * drafting sheet rather than another dark terminal. The OS preference seeds the
 * choice on first visit only — after that the player's own choice wins and does
 * not get overwritten when they change their system theme.
 */
function initialTheme(): ThemeName {
  const stored = loadTheme()
  if (stored) return stored
  if (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function useTheme(): [ThemeName, () => void] {
  const [theme, setTheme] = useState<ThemeName>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset['theme'] = theme
  }, [theme])

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: ThemeName = current === 'light' ? 'dark' : 'light'
      saveTheme(next)
      return next
    })
  }, [])

  return [theme, toggle]
}
