import { useEffect, useMemo, useRef } from 'react'
import type { Score } from '../../import/score'

/** Track colours, from the app's palette; tracks beyond five reuse them. */
const TRACK_COLORS = ['--c-brand', '--c-flat', '--c-sharp', '--c-in-tune', '--c-caution']
const BLACK_KEYS = new Set([1, 3, 6, 8, 10])
const HEADER = 18

function cssColor(probe: HTMLElement, token: string): string {
  probe.style.color = `var(${token})`
  return getComputedStyle(probe).color
}

/**
 * The score as a scrolling piano roll (FR-LS-04): one bar per note, coloured by track, bar lines
 * with their numbers, and the play position a fifth of the way across. Clicking moves the
 * position there.
 */
export function PianoRoll({
  score,
  position,
  subscribe,
  muted,
  onSeek,
}: {
  score: Score
  position: { readonly current: number }
  subscribe: (listener: () => void) => () => void
  muted: ReadonlySet<number>
  onSeek: (quarter: number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const { low, high, longest } = useMemo(() => {
    const midis = score.notes.map((n) => n.midi)
    return {
      low: Math.min(...midis) - 1,
      high: Math.max(...midis) + 1,
      longest: Math.max(...score.notes.map((n) => n.duration)),
    }
  }, [score])
  const view = useRef({ left: 0, pxPerQ: 40 })

  useEffect(() => {
    const el = canvas.current
    const p = probe.current
    if (!el || !p) return
    const draw = () => {
      const width = el.clientWidth
      const height = el.clientHeight
      const dpr = window.devicePixelRatio || 1
      if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
        el.width = Math.round(width * dpr)
        el.height = Math.round(height * dpr)
      }
      const g = el.getContext('2d')
      if (!g) return
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, width, height)

      const pos = position.current
      const pxPerQ = Math.min(60, Math.max(26, width / 16))
      const left = pos - (width * 0.2) / pxPerQ
      const right = left + width / pxPerQ
      view.current = { left, pxPerQ }
      const rows = high - low + 1
      const rowH = (height - HEADER) / rows
      const x = (q: number) => (q - left) * pxPerQ
      const y = (midi: number) => HEADER + (high - midi) * rowH

      const faint = cssColor(p, '--c-line')
      const ink = cssColor(p, '--c-fg-dim')
      const colors = TRACK_COLORS.map((t) => cssColor(p, t))

      // Black-key lanes.
      g.fillStyle = faint
      g.globalAlpha = 0.35
      for (let m = low; m <= high; m++) {
        if (BLACK_KEYS.has(((m % 12) + 12) % 12)) g.fillRect(0, y(m), width, rowH)
      }
      g.globalAlpha = 1

      // Bar lines and numbers.
      g.font = '11px system-ui, sans-serif'
      g.textBaseline = 'top'
      for (const m of score.measures) {
        if (m.start > right) break
        if (m.start + m.duration < left) continue
        const bx = Math.round(x(m.start)) + 0.5
        g.fillStyle = faint
        g.fillRect(bx, HEADER - 4, 1, height - HEADER + 4)
        g.fillStyle = ink
        g.fillText(m.number, bx + 3, 2)
      }

      // Notes: from the first that may still reach the window.
      const { notes } = score
      let lo = 0
      let hi = notes.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (notes[mid]!.start < left - longest) lo = mid + 1
        else hi = mid
      }
      for (let k = lo; k < notes.length; k++) {
        const n = notes[k]!
        if (n.start > right) break
        if (n.start + n.duration < left) continue
        const sounding = n.start <= pos && pos < n.start + n.duration
        g.globalAlpha = muted.has(n.track) ? 0.18 : sounding ? 1 : 0.62
        g.fillStyle = colors[n.track % colors.length]!
        const w = Math.max(2, n.duration * pxPerQ - 1.5)
        g.fillRect(x(n.start), y(n.midi) + 0.5, w, Math.max(2, rowH - 1))
      }
      g.globalAlpha = 1

      // Play position.
      g.fillStyle = cssColor(p, '--c-fg')
      g.fillRect(Math.round(x(pos)), 0, 2, height)
    }
    draw()
    const unsubscribe = subscribe(draw)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(draw) : null
    observer?.observe(el)
    return () => {
      unsubscribe()
      observer?.disconnect()
    }
  }, [score, low, high, longest, muted, position, subscribe])

  return (
    <div className="relative">
      <span ref={probe} aria-hidden="true" className="hidden" />
      <canvas
        ref={canvas}
        data-testid="piano-roll"
        role="img"
        aria-label="Các nốt của bản nhạc theo thời gian. Bấm để chọn chỗ bắt đầu nghe."
        className="block h-56 w-full cursor-pointer rounded-lg border border-border bg-background sm:h-72"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const { left, pxPerQ } = view.current
          onSeek(left + (e.clientX - rect.left) / pxPerQ)
        }}
      />
    </div>
  )
}
