import { describe, expect, it } from 'vitest'
import { chance, mulberry32, pick, randomInt, shuffle, uniform } from './rng'
import { createSimulatedListener } from './simulatedListener'

describe('mulberry32', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    const xs = Array.from({ length: 1000 }, () => a())
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()))
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...xs)).toBeLessThan(1)
    expect(mulberry32(1)()).not.toBe(mulberry32(2)())
  })

  it('is roughly uniform', () => {
    const rng = mulberry32(3)
    const mean = Array.from({ length: 20000 }, () => rng()).reduce((s, x) => s + x, 0) / 20000
    expect(mean).toBeCloseTo(0.5, 1)
  })
})

describe('helpers', () => {
  const rng = mulberry32(9)

  it('uniform and randomInt respect their bounds', () => {
    for (let i = 0; i < 500; i++) {
      const u = uniform(rng, 5, 7)
      expect(u >= 5 && u < 7).toBe(true)
      const n = randomInt(rng, 1, 3)
      expect([1, 2, 3]).toContain(n)
    }
  })

  it('chance matches its probability', () => {
    const hits = Array.from({ length: 10000 }, () => chance(rng, 0.2)).filter(Boolean).length
    expect(hits / 10000).toBeCloseTo(0.2, 1)
  })

  it('pick and shuffle keep the items', () => {
    expect(['a', 'b']).toContain(pick(rng, ['a', 'b']))
    expect(() => pick(rng, [])).toThrow(RangeError)
    expect(shuffle(rng, [1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4])
  })
})

describe('createSimulatedListener', () => {
  it('hits the target accuracy at its true threshold', () => {
    const l = createSimulatedListener({ trueThreshold: 20 })
    expect(l.pCorrect(20)).toBeCloseTo(0.7071, 4)
    expect(l.pCorrect(0)).toBe(0.5)
    expect(l.pCorrect(200)).toBeCloseTo(1, 4)
  })

  it('supports lapses and other guess rates', () => {
    const l = createSimulatedListener({
      trueThreshold: 10,
      guessRate: 1 / 3,
      lapseRate: 0.05,
      targetP: 0.75,
    })
    expect(l.pCorrect(10)).toBeCloseTo(0.75, 4)
    expect(l.pCorrect(1000)).toBeCloseTo(0.95, 4)
  })

  it('rejects impossible parameters', () => {
    expect(() => createSimulatedListener({ trueThreshold: 0 })).toThrow(RangeError)
    expect(() => createSimulatedListener({ trueThreshold: 10, targetP: 0.4 })).toThrow(RangeError)
  })
})
