import { describe, expect, it } from 'vitest'
import { levelTrend, median, rateTrend, splitWeeks, thresholdChange } from './trend'

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 1, 12)

describe('splitWeeks', () => {
  it('puts the last 7 days first and the 7 before second, dropping older and future items', () => {
    const items = [0, 3, 6.9, 7, 13.9, 14, -1].map((d) => ({ createdAt: NOW - d * DAY }))
    const [a, b] = splitWeeks(items, NOW)
    expect(a.map((x) => (NOW - x.createdAt) / DAY)).toEqual([0, 3, 6.9])
    expect(b.map((x) => (NOW - x.createdAt) / DAY)).toEqual([7, 13.9])
  })
})

describe('median', () => {
  it('handles odd and even lengths', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
  })
})

describe('levelTrend', () => {
  const n = (v: number, k = 10) => Array<number>(k).fill(v)

  it('needs enough answers this week', () => {
    expect(levelTrend(n(20, 9), n(30))).toBeUndefined()
  })

  it('reports no comparison without enough answers last week', () => {
    expect(levelTrend(n(20), n(30, 3))).toEqual({
      now: 20,
      before: undefined,
      direction: undefined,
      count: 10,
    })
  })

  it('treats a lower level as better and small moves as the same', () => {
    expect(levelTrend(n(20), n(30))?.direction).toBe('better')
    expect(levelTrend(n(30), n(20))?.direction).toBe('worse')
    expect(levelTrend(n(19), n(20))?.direction).toBe('same')
  })
})

describe('rateTrend', () => {
  const r = (hits: number, total = 20) => Array.from({ length: total }, (_, i) => i < hits)

  it('treats a higher rate as better', () => {
    expect(rateTrend(r(16), r(12))).toMatchObject({ now: 0.8, before: 0.6, direction: 'better' })
    expect(rateTrend(r(12), r(16))?.direction).toBe('worse')
    expect(rateTrend(r(13, 40), r(12, 40))?.direction).toBe('same')
  })

  it('needs enough answers this week', () => {
    expect(rateTrend(r(5, 9), r(12))).toBeUndefined()
  })
})

describe('thresholdChange', () => {
  it('compares with the previous measurement', () => {
    expect(thresholdChange({ thresholdCents: 10 }, { thresholdCents: 15 })).toEqual({
      deltaCents: -5,
      direction: 'better',
    })
    expect(thresholdChange({ thresholdCents: 15 }, { thresholdCents: 10 })?.direction).toBe('worse')
    expect(thresholdChange({ thresholdCents: 10 }, undefined)).toBeUndefined()
  })
})
