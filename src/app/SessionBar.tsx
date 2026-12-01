import { Coffee, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { continuousPracticeStart, needsBreak } from '../training/progress'
import { Surface } from '../ui/Surface'
import { TierBadge } from '../ui/TierBadge'
import { TIER_ROUTES, hrefFor } from './routes'
import { routeForTier, useSession } from './sessionStore'

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Today's session guide (FR-SE-01): current block, countdown and the step to the next tier. */
export function SessionBar() {
  const active = useSession((s) => s.active)
  const next = useSession((s) => s.next)
  const finish = useSession((s) => s.finish)
  const now = useNow(500)
  if (!active) return null

  const block = active.blocks[active.index]!
  const remaining = active.blockStartedAt + block.minutes * 60_000 - now
  const timeUp = remaining <= 0
  const last = active.index === active.blocks.length - 1
  const title = TIER_ROUTES.find((r) => r.tier === block.tier)!.title
  const nextTitle = last
    ? null
    : TIER_ROUTES.find((r) => r.tier === active.blocks[active.index + 1]!.tier)!.title

  return (
    <Surface
      variant="card"
      className={`mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 p-4 ${timeUp ? 'ring-2 ring-brand' : ''}`}
      role="region"
      aria-label="Tiến trình buổi tập"
    >
      <ol className="flex items-center gap-1.5" aria-label="Các phần của buổi tập">
        {active.blocks.map((b, i) => (
          <li
            key={b.tier}
            className={i === active.index ? '' : i < active.index ? 'opacity-40' : 'opacity-70'}
            aria-current={i === active.index ? 'step' : undefined}
          >
            <TierBadge tier={b.tier} size={i === active.index ? 'lg' : 'sm'} />
          </li>
        ))}
      </ol>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-fg-dim">
          Phần {active.index + 1}/{active.blocks.length}:{' '}
          <a
            href={hrefFor(routeForTier(block.tier))}
            className="font-semibold text-fg underline-offset-2 hover:underline"
          >
            {title}
          </a>
        </p>
        <p className="display-number text-xl font-semibold" aria-live="off">
          {timeUp ? 'Hết giờ phần này' : `Còn ${clock(remaining)}`}
        </p>
      </div>
      <button
        type="button"
        className={`btn ${timeUp ? 'btn--primary' : 'btn--quiet'}`}
        onClick={() => void (last ? finish() : next())}
      >
        {last ? 'Kết thúc buổi tập' : `Sang ${nextTitle}`}
      </button>
    </Surface>
  )
}

/** FR-SE-02: after 20 minutes of continuous practice, suggest resting the ears. */
export function BreakReminder() {
  const activity = useSession((s) => s.activity)
  const dismissedRun = useSession((s) => s.dismissedRun)
  const dismiss = useSession((s) => s.dismissBreak)
  const now = useNow(15_000)
  if (!needsBreak(activity, now)) return null
  if (dismissedRun !== null && continuousPracticeStart(activity, now) === dismissedRun) return null

  return (
    <Surface variant="card" className="mb-6 flex items-start gap-3 p-4" role="status">
      <Coffee
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-brand-text"
        strokeWidth={1.75}
      />
      <p className="flex-1 text-sm leading-relaxed text-fg-dim">
        <span className="font-semibold text-fg">Bạn đã tập 20 phút liên tục.</span> Tai mỏi sẽ làm
        kết quả kém chính xác. Nghỉ khoảng 5 phút rồi tập tiếp.
      </p>
      <button
        type="button"
        className="btn btn--quiet min-h-10 px-3"
        onClick={dismiss}
        aria-label="Ẩn lời nhắc nghỉ"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </Surface>
  )
}
