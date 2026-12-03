export const COLOR_MODES = ['light', 'dark'] as const
export type ColorMode = (typeof COLOR_MODES)[number]

const STORAGE_KEY = 'aj-theme'

export function isColorMode(value: string | null | undefined): value is ColorMode {
  return value === 'light' || value === 'dark'
}

export function readColorMode(): ColorMode {
  if (typeof window === 'undefined') {
    return 'light'
  }

  return isColorMode(window.localStorage.getItem(STORAGE_KEY))
    ? (window.localStorage.getItem(STORAGE_KEY) as ColorMode)
    : 'light'
}

export function applyColorMode(mode: ColorMode): void {
  document.documentElement.classList.toggle('dark', mode === 'dark')
  document.documentElement.style.colorScheme = mode
}

export function persistColorMode(mode: ColorMode): void {
  window.localStorage.setItem(STORAGE_KEY, mode)
}
