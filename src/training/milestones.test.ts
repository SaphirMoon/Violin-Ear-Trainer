import { describe, expect, it } from 'vitest'
import { REASSESS_AFTER_DAYS, VIOLIN_UNLOCK_CENTS, reassessment, violinUnlock } from './milestones'

const day = 86_400_000

describe('reassessment (FR-AS-04)', () => {
  const now = 100 * day

  it('is not due before the first assessment', () => {
    expect(reassessment([], now)).toEqual({ due: false })
  })

  it('becomes due 7 days after the latest assessment', () => {
    expect(REASSESS_AFTER_DAYS).toBe(7)
    expect(reassessment([{ createdAt: now - 3 * day }], now)).toEqual({
      due: false,
      daysSince: 3,
      latestAt: now - 3 * day,
    })
    expect(
      reassessment([{ createdAt: now - 20 * day }, { createdAt: now - 7 * day }], now),
    ).toMatchObject({
      due: true,
      daysSince: 7,
    })
  })
})

describe('violinUnlock (FR-DI-05)', () => {
  it('stays locked without evidence or at 25 cents and above', () => {
    expect(VIOLIN_UNLOCK_CENTS).toBe(25)
    expect(violinUnlock([])).toEqual({ unlocked: false, bestSineCents: undefined })
    expect(violinUnlock([31, 25])).toEqual({ unlocked: false, bestSineCents: 25 })
  })

  it('unlocks from a sine assessment or the sine practice level below 25', () => {
    expect(violinUnlock([30, 24.5]).unlocked).toBe(true)
    expect(violinUnlock([30], 18)).toEqual({ unlocked: true, bestSineCents: 18 })
  })

  it('never takes away a timbre already practised', () => {
    expect(violinUnlock([40], 40, true).unlocked).toBe(true)
  })
})
