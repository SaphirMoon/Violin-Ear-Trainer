import type { ThemePreference } from '../db/schema'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'vet-theme'
/** Browser chrome colour per theme (matches --background). */
const CHROME: Record<Theme, string> = { dark: '#0a0a0a', light: '#ffffff' }

const systemDark = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches

export function resolveTheme(pref: ThemePreference | undefined, prefersDark: boolean): Theme {
  if (pref === 'dark' || pref === 'light') return pref
  return prefersDark ? 'dark' : 'light'
}

/**
 * Sets the `.dark` class (shadcn/ui dark mode) and data-theme on <html>, and the browser chrome colour. The preference is also kept in
 * localStorage so the next start paints the right theme before IndexedDB has loaded.
 */
export function applyTheme(pref: ThemePreference | undefined): Theme {
  const theme = resolveTheme(pref, systemDark())
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', CHROME[theme])
  try {
    localStorage.setItem(STORAGE_KEY, pref ?? 'system')
  } catch {
    // Storage blocked: the theme still applies for this visit.
  }
  return theme
}

/** The preference last applied on this device, or null when none is stored. */
export function storedThemePreference(): ThemePreference | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v === 'dark' || v === 'light' || v === 'system') return v
  } catch {
    // Storage blocked.
  }
  return null
}

export function cachedThemePreference(): ThemePreference {
  return storedThemePreference() ?? 'system'
}

/** Re-applies the theme when the OS switches between dark and light (preference "system"). */
export function watchSystemTheme(pref: ThemePreference | undefined): () => void {
  if (pref !== undefined && pref !== 'system') return () => {}
  if (typeof matchMedia !== 'function') return () => {}
  const mq = matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => applyTheme(pref)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}
