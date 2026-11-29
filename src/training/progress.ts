import type { IntervalName } from '../theory/intervals'

/**
 * Pure aggregations for the progress dashboard (FR-PR-01) and the break reminder (FR-SE-02).
 * Days are local calendar days.
 */
const DAY_MS = 86_400_000

/** Local calendar day as 'YYYY-MM-DD'. */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function startOfDay(ms: number): number {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Shift by whole local days (DST-safe). */
function addDays(ms: number, days: number): number {
  const d = new Date(ms)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export function practiceDays(timestamps: readonly number[]): Set<string> {
  return new Set(timestamps.map(dayKey))
}

/**
 * Consecutive practice days ending today, or ending yesterday if today has no practice yet
 * (a streak is not broken until the day is over).
 */
export function currentStreak(days: ReadonlySet<string>, now = Date.now()): number {
  let cursor = startOfDay(now)
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1)
  let streak = 0
  while (days.has(dayKey(cursor))) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

/** Practice days in the current week, Monday to Sunday (target ≥ 5). */
export function daysThisWeek(days: ReadonlySet<string>, now = Date.now()): number {
  const today = startOfDay(now)
  const mondayOffset = (new Date(today).getDay() + 6) % 7
  let count = 0
  for (let i = 0; i <= mondayOffset; i++) {
    if (days.has(dayKey(addDays(today, -i)))) count++
  }
  return count
}

/** The last `n` days, oldest first, flagged with whether there was practice. */
export function recentDays(
  days: ReadonlySet<string>,
  n = 28,
  now = Date.now(),
): { key: string; practiced: boolean; date: number }[] {
  const today = startOfDay(now)
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(today, i - n + 1)
    const key = dayKey(date)
    return { key, practiced: days.has(key), date }
  })
}

export interface ThresholdPoint {
  date: number
  sine?: number
  violin?: number
}

/** One point per day and timbre: the day's last measurement. */
export function thresholdSeries(
  assessments: readonly { createdAt: number; timbre: string; thresholdCents: number }[],
): ThresholdPoint[] {
  const byDay = new Map<string, ThresholdPoint>()
  for (const a of [...assessments].sort((x, y) => x.createdAt - y.createdAt)) {
    if (a.timbre !== 'sine' && a.timbre !== 'violin') continue
    const key = dayKey(a.createdAt)
    const point = byDay.get(key) ?? { date: startOfDay(a.createdAt) }
    point[a.timbre] = a.thresholdCents
    byDay.set(key, point)
  }
  return [...byDay.values()]
}

export interface Rate {
  correct: number
  total: number
}

/** Tier 2 accuracy per drone interval. */
export function accuracyByInterval(
  trials: readonly { interval?: IntervalName; isCorrect: boolean }[],
  intervals: readonly IntervalName[],
): Record<string, Rate> {
  const out: Record<string, Rate> = Object.fromEntries(
    intervals.map((i) => [i, { correct: 0, total: 0 }]),
  )
  for (const t of trials) {
    if (!t.interval || !out[t.interval]) continue
    out[t.interval]!.total++
    if (t.isCorrect) out[t.interval]!.correct++
  }
  return out
}

export function rate(r: Rate): number | null {
  return r.total ? r.correct / r.total : null
}

/** Self-judgement calibration per ISO-ish week (Monday start), oldest first. */
export function calibrationByWeek(
  takes: readonly { createdAt: number; matched: boolean }[],
): { weekStart: number; rate: number; total: number }[] {
  const weeks = new Map<number, Rate>()
  for (const t of takes) {
    const day = startOfDay(t.createdAt)
    const monday = addDays(day, -((new Date(day).getDay() + 6) % 7))
    const r = weeks.get(monday) ?? { correct: 0, total: 0 }
    r.total++
    if (t.matched) r.correct++
    weeks.set(monday, r)
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([weekStart, r]) => ({ weekStart, rate: r.correct / r.total, total: r.total }))
}

/**
 * FR-SE-02: start of the current run of continuous practice. Activity separated by less than
 * `gapMs` counts as one run. Returns null without recent activity.
 */
export function continuousPracticeStart(
  activity: readonly number[],
  now = Date.now(),
  gapMs = 5 * 60_000,
): number | null {
  const sorted = [...activity].sort((a, b) => a - b)
  const last = sorted.at(-1)
  if (last === undefined || now - last > gapMs) return null
  let start = last
  for (let i = sorted.length - 2; i >= 0; i--) {
    if (start - sorted[i]! > gapMs) break
    start = sorted[i]!
  }
  return start
}

export const BREAK_AFTER_MS = 20 * 60_000

export function needsBreak(activity: readonly number[], now = Date.now()): boolean {
  const start = continuousPracticeStart(activity, now)
  return start !== null && now - start >= BREAK_AFTER_MS
}

export { DAY_MS }
