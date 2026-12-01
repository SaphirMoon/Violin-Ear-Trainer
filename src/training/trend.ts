/**
 * Week-over-week trend per tier for the home page: the last 7 days against the 7 days before.
 * Pure functions; the loader in db/insights.ts feeds them stored trials and takes.
 */

export type TrendDirection = 'better' | 'worse' | 'same'

export interface TierTrend {
  /** This week's value: cents (lower is better) or a 0–1 rate (higher is better). */
  now: number
  /** The week before, when there was enough data then. */
  before?: number
  direction?: TrendDirection
  /** Answers or takes behind `now`. */
  count: number
}

/** Fewest answers in a week before a value is shown at all. */
export const MIN_TREND_SAMPLES = 10
/** A cents level must move by this fraction to count as a change (staircases jitter). */
export const CENTS_CHANGE = 0.1
/** A rate must move by this many points (0–1) to count as a change. */
export const RATE_CHANGE = 0.05

export function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2
}

/** Splits items into [last 7 days, the 7 days before] by `createdAt`. */
export function splitWeeks<T extends { createdAt: number }>(
  items: readonly T[],
  now = Date.now(),
): [T[], T[]] {
  const week = 7 * 86_400_000
  const thisWeek: T[] = []
  const lastWeek: T[] = []
  for (const item of items) {
    const age = now - item.createdAt
    if (age < 0) continue
    if (age < week) thisWeek.push(item)
    else if (age < 2 * week) lastWeek.push(item)
  }
  return [thisWeek, lastWeek]
}

function compare(
  now: number,
  before: number | undefined,
  lowerIsBetter: boolean,
): TrendDirection | undefined {
  if (before === undefined) return undefined
  const change = lowerIsBetter ? (before > 0 ? (before - now) / before : 0) : now - before
  const limit = lowerIsBetter ? CENTS_CHANGE : RATE_CHANGE
  if (change >= limit) return 'better'
  if (change <= -limit) return 'worse'
  return 'same'
}

/** Median staircase level (cents) this week against last week; lower is better. */
export function levelTrend(
  thisWeek: readonly number[],
  lastWeek: readonly number[],
): TierTrend | undefined {
  if (thisWeek.length < MIN_TREND_SAMPLES) return undefined
  const now = median(thisWeek)
  const before = lastWeek.length >= MIN_TREND_SAMPLES ? median(lastWeek) : undefined
  return { now, before, direction: compare(now, before, true), count: thisWeek.length }
}

/** Share of hits this week against last week; higher is better. */
export function rateTrend(
  thisWeek: readonly boolean[],
  lastWeek: readonly boolean[],
): TierTrend | undefined {
  if (thisWeek.length < MIN_TREND_SAMPLES) return undefined
  const share = (xs: readonly boolean[]) => xs.filter(Boolean).length / xs.length
  const now = share(thisWeek)
  const before = lastWeek.length >= MIN_TREND_SAMPLES ? share(lastWeek) : undefined
  return { now, before, direction: compare(now, before, false), count: thisWeek.length }
}

/** Change between the last two threshold measurements of the same sound and register. */
export function thresholdChange(
  latest: { thresholdCents: number },
  previous: { thresholdCents: number } | undefined,
): { deltaCents: number; direction: TrendDirection } | undefined {
  if (!previous) return undefined
  const deltaCents = latest.thresholdCents - previous.thresholdCents
  return { deltaCents, direction: compare(latest.thresholdCents, previous.thresholdCents, true)! }
}
