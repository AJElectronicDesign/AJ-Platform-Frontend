import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createContext, useContext } from 'react'
import {
  applyColorMode,
  persistColorMode,
  readColorMode,
  type ColorMode,
} from '@/shared/theme/color-mode'

interface ThemeContextValue {
  mode: ColorMode
  setMode: (mode: ColorMode) => void
  toggle: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>(readColorMode)

  useEffect(() => {
    applyColorMode(mode)
    persistColorMode(mode)
  }, [mode])

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      setMode: setModeState,
      toggle: () => setModeState((current) => (current === 'dark' ? 'light' : 'dark')),
    }),
    [mode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)

  if (!value) {
    throw new Error('useTheme must be used within ThemeProvider')
  }

  return value
}
