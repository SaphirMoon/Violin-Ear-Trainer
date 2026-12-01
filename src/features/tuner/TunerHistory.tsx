import { useEffect, useRef } from 'react'
import { tunerZone } from '../../training/judgement'

export interface HistoryPoint {
  at: number
  cents: number | null
}

const WINDOW_MS = 10_000
const RANGE = 50

/** The last 10 seconds of deviation as a line, drawn on a canvas every animation frame (FR-PL-04). */
export function TunerHistory({ points }: { points: { current: HistoryPoint[] } }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let raf = 0
    const draw = () => {
      // Read the theme's colours every frame so a dark/light switch applies at once.
      const css = getComputedStyle(document.documentElement)
      const token = (name: string) => css.getPropertyValue(name).trim()
      const color = {
        good: token('--c-in-tune'),
        close: token('--c-caution'),
        off: token('--c-sharp'),
      }
      const el = canvas.current
      const ctx = el?.getContext('2d')
      if (el && ctx) {
        const dpr = window.devicePixelRatio || 1
        const w = el.clientWidth
        const h = el.clientHeight
        if (el.width !== w * dpr) {
          el.width = w * dpr
          el.height = h * dpr
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, w, h)
        const y = (c: number) =>
          h / 2 - (Math.max(-RANGE, Math.min(RANGE, c)) / RANGE) * (h / 2 - 4)
        // ±5 band and centre line.
        ctx.globalAlpha = 0.14
        ctx.fillStyle = color.good
        ctx.fillRect(0, y(5), w, y(-5) - y(5))
        ctx.globalAlpha = 1
        ctx.strokeStyle = token('--c-line-strong')
        ctx.beginPath()
        ctx.moveTo(0, h / 2)
        ctx.lineTo(w, h / 2)
        ctx.stroke()

        const now = performance.now()
        const list = points.current
        while (list.length && now - list[0]!.at > WINDOW_MS) list.shift()
        ctx.lineWidth = 2.5
        ctx.lineCap = 'round'
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1]!
          const b = list[i]!
          if (a.cents === null || b.cents === null) continue
          const x = (p: HistoryPoint) => w - ((now - p.at) / WINDOW_MS) * w
          ctx.strokeStyle = color[tunerZone(b.cents)]
          ctx.beginPath()
          ctx.moveTo(x(a), y(a.cents))
          ctx.lineTo(x(b), y(b.cents))
          ctx.stroke()
        }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [points])

  return (
    <canvas
      ref={canvas}
      className="h-32 w-full rounded-[16px] bg-sunken"
      role="img"
      aria-label="Độ lệch cent trong 10 giây gần nhất"
    />
  )
}
