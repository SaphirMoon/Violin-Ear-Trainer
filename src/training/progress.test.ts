import { describe, expect, it } from 'vitest'
import {
  BREAK_AFTER_MS,
  accuracyByInterval,
  calibrationByWeek,
  continuousPracticeStart,
  currentStreak,
  dayKey,
  daysThisWeek,
  needsBreak,
  practiceDays,
  rate,
  recentDays,
  thresholdSeries,
} from './progress'

/** Local time helper: year, month (1-12), day, hour. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

describe('days and streaks', () => {
  it('keys local calendar days', () => {
    expect(dayKey(at(2026, 11, 29, 23))).toBe('2026-11-29')
    expect(dayKey(at(2026, 11, 30, 0))).toBe('2026-11-30')
  })

  it('counts a streak ending today or yesterday', () => {
    const days = practiceDays([at(2026, 11, 27), at(2026, 11, 28), at(2026, 11, 29)])
    expect(currentStreak(days, at(2026, 11, 29))).toBe(3)
    expect(currentStreak(days, at(2026, 11, 30, 8))).toBe(3) // today not practised yet
    expect(currentStreak(days, at(2026, 12, 1))).toBe(0)
    expect(currentStreak(new Set(), at(2026, 11, 29))).toBe(0)
  })

  it('counts practice days in the Monday-start week', () => {
    // 2026-11-29 is a Sunday; that week runs Mon 23 … Sun 29.
    const days = practiceDays([
      at(2026, 11, 22),
      at(2026, 11, 23),
      at(2026, 11, 25),
      at(2026, 11, 29),
    ])
    expect(daysThisWeek(days, at(2026, 11, 29))).toBe(3)
    expect(daysThisWeek(days, at(2026, 11, 23))).toBe(1)
  })

  it('lists the last n days oldest first', () => {
    const days = practiceDays([at(2026, 11, 29), at(2026, 11, 27)])
    const list = recentDays(days, 4, at(2026, 11, 29))
    expect(list.map((d) => d.key)).toEqual(['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])
    expect(list.map((d) => d.practiced)).toEqual([false, true, false, true])
  })
})

describe('series for charts', () => {
  it('keeps the last threshold per day and timbre', () => {
    const s = thresholdSeries([
      { createdAt: at(2026, 11, 20, 9), timbre: 'sine', thresholdCents: 30 },
      { createdAt: at(2026, 11, 20, 10), timbre: 'sine', thresholdCents: 26 },
      { createdAt: at(2026, 11, 20, 11), timbre: 'violin', thresholdCents: 35 },
      { createdAt: at(2026, 11, 27), timbre: 'sine', thresholdCents: 21 },
      { createdAt: at(2026, 11, 27), timbre: 'complex', thresholdCents: 99 },
    ])
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({ sine: 26, violin: 35 })
    expect(s[1]).toEqual({ date: new Date(2026, 10, 27).getTime(), sine: 21 })
  })

  it('computes tier 2 accuracy per interval', () => {
    const acc = accuracyByInterval(
      [
        { interval: 'P5', isCorrect: true },
        { interval: 'P5', isCorrect: false },
        { interval: 'P1', isCorrect: true },
        { interval: 'M3', isCorrect: true },
        { isCorrect: true },
      ],
      ['P1', 'P8', 'P5'],
    )
    expect(acc).toEqual({
      P1: { correct: 1, total: 1 },
      P8: { correct: 0, total: 0 },
      P5: { correct: 1, total: 2 },
    })
    expect(rate(acc.P5!)).toBe(0.5)
    expect(rate(acc.P8!)).toBeNull()
  })

  it('groups calibration by Monday-start week', () => {
    const weeks = calibrationByWeek([
      { createdAt: at(2026, 11, 24), matched: true },
      { createdAt: at(2026, 11, 29), matched: false },
      { createdAt: at(2026, 11, 30), matched: true },
    ])
    expect(weeks.map((w) => [dayKey(w.weekStart), w.rate, w.total])).toEqual([
      ['2026-11-23', 0.5, 2],
      ['2026-11-30', 1, 1],
    ])
  })
})

describe('break reminder (FR-SE-02)', () => {
  const min = 60_000
  const t0 = at(2026, 11, 29, 9)

  it('finds the start of the current continuous run', () => {
    const activity = [t0, t0 + 2 * min, t0 + 4 * min, t0 + 15 * min, t0 + 18 * min]
    expect(continuousPracticeStart(activity, t0 + 19 * min)).toBe(t0 + 15 * min) // 11-min gap breaks it
    expect(continuousPracticeStart(activity, t0 + 30 * min)).toBeNull() // idle for 12 minutes
    expect(continuousPracticeStart([], t0)).toBeNull()
  })

  it('asks for a break after 20 minutes of continuous practice', () => {
    const steady = Array.from({ length: 22 }, (_, i) => t0 + i * min)
    expect(needsBreak(steady, t0 + 21 * min)).toBe(true)
    expect(needsBreak(steady.slice(0, 10), t0 + 10 * min)).toBe(false)
    expect(BREAK_AFTER_MS).toBe(20 * min)
  })
})
