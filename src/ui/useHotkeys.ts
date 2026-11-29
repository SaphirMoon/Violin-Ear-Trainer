import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Global keyboard shortcuts (NFR-03: one hand on the instrument). Keys are KeyboardEvent.key
 * values such as 'ArrowUp' or ' '. Ignored while typing in a form field.
 */
export function useHotkeys(bindings: Record<string, () => void>, enabled = true) {
  const latest = useRef(bindings)
  useLayoutEffect(() => {
    latest.current = bindings
  })

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
      const target = e.target as HTMLElement | null
      if (target?.closest('input, select, textarea, [contenteditable="true"]')) return
      const action = latest.current[e.key]
      if (!action) return
      e.preventDefault()
      action()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
