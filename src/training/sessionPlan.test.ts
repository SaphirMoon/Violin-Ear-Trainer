import { describe, expect, it } from 'vitest'
import { DEFAULT_SESSION_BLOCKS, totalMinutes } from './sessionPlan'

describe('DEFAULT_SESSION_BLOCKS', () => {
  it('follows FR-SE-01 order and durations', () => {
    expect(DEFAULT_SESSION_BLOCKS.map((b) => [b.tier, b.minutes])).toEqual([
      [1, 2],
      [2, 4],
      [3, 3],
      [4, 4],
    ])
  })

  it('fits the 10-15 minute budget', () => {
    const total = totalMinutes(DEFAULT_SESSION_BLOCKS)
    expect(total).toBe(13)
    expect(total).toBeGreaterThanOrEqual(10)
    expect(total).toBeLessThanOrEqual(15)
  })

  it('sums an empty plan to zero', () => {
    expect(totalMinutes([])).toBe(0)
  })
})
