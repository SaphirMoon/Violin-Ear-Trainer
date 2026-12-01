import type { Rng } from './rng'

/**
 * FR-ID-05 (spaced repetition, lightweight): items answered wrongly come back more often.
 * Weight = 1 + 3 × error rate over the item's last `window` answers; items never seen get 2 so
 * they are introduced early.
 */
export function itemWeights<T extends string | number>(
  items: readonly T[],
  history: readonly { item: T; correct: boolean }[],
  window = 8,
): Map<T, number> {
  const weights = new Map<T, number>()
  for (const item of items) {
    const recent = history.filter((h) => h.item === item).slice(-window)
    if (recent.length === 0) {
      weights.set(item, 2)
      continue
    }
    const errorRate = recent.filter((h) => !h.correct).length / recent.length
    weights.set(item, 1 + 3 * errorRate)
  }
  return weights
}

/** Picks an item with probability proportional to its weight, optionally excluding one. */
export function weightedPick<T>(
  rng: Rng,
  items: readonly T[],
  weights: ReadonlyMap<T, number>,
  exclude?: T,
): T {
  const pool =
    items.length > 1 && exclude !== undefined ? items.filter((i) => i !== exclude) : items
  if (pool.length === 0) throw new RangeError('Nothing to pick from')
  const total = pool.reduce((sum, i) => sum + (weights.get(i) ?? 1), 0)
  let r = rng() * total
  for (const item of pool) {
    r -= weights.get(item) ?? 1
    if (r < 0) return item
  }
  return pool[pool.length - 1]!
}
