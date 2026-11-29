import { describe, expect, it } from 'vitest'
import { mulberry32 } from './rng'
import { createSimulatedListener } from './simulatedListener'
import {
  ASSESSMENT_STAIRCASE,
  TRAINING_STAIRCASE,
  createStaircase,
  isFinished,
  percentCorrect,
  recordAnswer,
  threshold,
  type StaircaseConfig,
  type StaircaseState,
} from './staircase'

const answer = (state: StaircaseState, pattern: string) =>
  [...pattern].reduce((s, c) => recordAnswer(s, c === '1'), state)

describe('createStaircase', () => {
  it('starts at the configured level with no history', () => {
    const s = createStaircase(ASSESSMENT_STAIRCASE)
    expect(s.level).toBe(50)
    expect(s.trials).toEqual([])
    expect(threshold(s)).toBeNull()
    expect(percentCorrect(s)).toBeNull()
    expect(isFinished(s)).toBe(false)
  })

  it('clamps a custom start level', () => {
    expect(createStaircase(ASSESSMENT_STAIRCASE, 500).level).toBe(100)
  })

  it('rejects invalid configs', () => {
    const bad = (patch: Partial<StaircaseConfig>) => () =>
      createStaircase({ ...ASSESSMENT_STAIRCASE, ...patch })
    expect(bad({ minLevel: 0 })).toThrow(RangeError)
    expect(bad({ minLevel: 200 })).toThrow(RangeError)
    expect(bad({ initialStepFactor: 1 })).toThrow(RangeError)
    expect(bad({ finalStepFactor: 0.5 })).toThrow(RangeError)
    expect(bad({ nDown: 0 })).toThrow(RangeError)
    expect(bad({ nDown: 1.5 })).toThrow(RangeError)
  })
})

describe('2-down/1-up stepping', () => {
  it('needs two correct answers to step down by ×1.5', () => {
    let s = createStaircase(ASSESSMENT_STAIRCASE)
    s = recordAnswer(s, true)
    expect(s.level).toBe(50)
    s = recordAnswer(s, true)
    expect(s.level).toBeCloseTo(50 / 1.5, 9)
  })

  it('steps up after a single wrong answer and resets the run', () => {
    let s = answer(createStaircase(ASSESSMENT_STAIRCASE), '10')
    expect(s.level).toBeCloseTo(75, 9)
    s = recordAnswer(s, true)
    expect(s.level).toBeCloseTo(75, 9) // run restarted
  })

  it('counts a reversal when the direction changes, at the presented level', () => {
    // down (50→33.3), then up at 33.3 → reversal, then down at 50 → reversal
    const s = answer(createStaircase(ASSESSMENT_STAIRCASE), '11011')
    expect(s.trials.map((t) => t.reversal)).toEqual([false, false, true, false, true])
    expect(s.reversalLevels[0]).toBeCloseTo(50 / 1.5, 9)
    expect(s.reversalLevels[1]).toBeCloseTo(50, 9)
  })

  it('switches to the final ×1.2 step after four reversals', () => {
    // down, up (rev 1), down (rev 2), up (rev 3), down (rev 4): steps so far used ×1.5
    let s = answer(createStaircase(ASSESSMENT_STAIRCASE), '11' + '011' + '011')
    expect(s.reversalLevels).toHaveLength(4)
    const before = s.level
    s = recordAnswer(s, false) // rev 5 → the step after it uses ×1.2
    expect(s.reversalLevels).toHaveLength(5)
    expect(s.level).toBeCloseTo(before * 1.2, 9)
  })

  it('stays inside [minLevel, maxLevel]', () => {
    const up = answer(createStaircase(ASSESSMENT_STAIRCASE), '0000000')
    expect(up.level).toBe(100)
    const down = answer(createStaircase(ASSESSMENT_STAIRCASE), '1'.repeat(60))
    expect(down.level).toBe(0.5)
  })
})

describe('3-down/1-up training staircase', () => {
  it('needs three correct answers to step down and never finishes', () => {
    let s = answer(createStaircase(TRAINING_STAIRCASE), '11')
    expect(s.level).toBe(50)
    s = recordAnswer(s, true)
    expect(s.level).toBeCloseTo(50 / 1.5, 9)
    s = answer(s, '10'.repeat(200))
    expect(isFinished(s)).toBe(false)
  })
})

describe('stopping rules and threshold (FR-AS-02)', () => {
  it('stops at 80 trials', () => {
    const s = answer(createStaircase(ASSESSMENT_STAIRCASE), '1'.repeat(80))
    expect(s.trials).toHaveLength(80)
    expect(isFinished(s)).toBe(true)
  })

  it('stops at 12 reversals', () => {
    let s = answer(createStaircase(ASSESSMENT_STAIRCASE), '11')
    while (!isFinished(s)) s = answer(s, s.lastDirection === 'down' ? '0' : '11')
    expect(s.reversalLevels).toHaveLength(12)
  })

  it('takes the geometric mean of the last eight reversals', () => {
    let s = answer(createStaircase(ASSESSMENT_STAIRCASE), '11')
    while (!isFinished(s)) s = answer(s, s.lastDirection === 'down' ? '0' : '11')
    const last8 = s.reversalLevels.slice(-8)
    const expected = Math.exp(last8.reduce((a, v) => a + Math.log(v), 0) / 8)
    expect(threshold(s)).toBeCloseTo(expected, 9)
  })

  it('falls back to fewer reversals, or the current level', () => {
    const one = answer(createStaircase(ASSESSMENT_STAIRCASE), '110')
    expect(threshold(one)).toBeCloseTo(50 / 1.5, 9)
    const none = answer(createStaircase(ASSESSMENT_STAIRCASE), '11')
    expect(threshold(none)).toBeCloseTo(none.level, 9)
  })

  it('reports percent correct overall and over a window', () => {
    const s = answer(createStaircase(TRAINING_STAIRCASE), '1101')
    expect(percentCorrect(s)).toBe(0.75)
    expect(percentCorrect(s, 2)).toBe(0.5)
  })
})

describe('persistence', () => {
  it('survives a JSON round trip and continues identically', () => {
    const s = answer(createStaircase(TRAINING_STAIRCASE), '1110111011')
    const restored = JSON.parse(JSON.stringify(s)) as StaircaseState
    expect(restored).toEqual(s)
    expect(recordAnswer(restored, false)).toEqual(recordAnswer(s, false))
  })
})

describe('acceptance: simulated listener (FR-AS-02)', () => {
  function runAssessment(seed: number, trueThreshold: number, slope: number): number {
    const rng = mulberry32(seed)
    const listener = createSimulatedListener({ trueThreshold, slope })
    let s = createStaircase(ASSESSMENT_STAIRCASE)
    while (!isFinished(s)) s = recordAnswer(s, listener.respond(s.level, rng))
    return threshold(s)!
  }

  const runs = (slope: number) =>
    Array.from({ length: 1000 }, (_, i) => runAssessment(i + 1, 20, slope))
  const shareIn = (xs: number[]) => xs.filter((t) => t >= 15 && t <= 27).length / xs.length
  const geoMean = (xs: number[]) => Math.exp(xs.reduce((a, x) => a + Math.log(x), 0) / xs.length)

  // Revised acceptance (agreed 2026-11-29, see docs/requirements.md FR-AS-02).
  it('is unbiased: geometric mean of 1000 estimates lies within 18–22 cents', () => {
    expect(geoMean(runs(2))).toBeGreaterThanOrEqual(18)
    expect(geoMean(runs(2))).toBeLessThanOrEqual(22)
    expect(geoMean(runs(4))).toBeGreaterThanOrEqual(18)
    expect(geoMean(runs(4))).toBeLessThanOrEqual(22)
  })

  it('lands within 15–27 cents in ≥ 90 % of runs for a steep listener (β = 4)', () => {
    expect(shareIn(runs(4))).toBeGreaterThanOrEqual(0.9)
  })

  it('lands within 15–27 cents in ≥ 70 % of runs for a shallow listener (β = 2)', () => {
    expect(shareIn(runs(2))).toBeGreaterThanOrEqual(0.7)
  })

  it('3-down/1-up training hovers near 79 % correct', () => {
    const rng = mulberry32(7)
    const listener = createSimulatedListener({ trueThreshold: 20, targetP: 0.7937 })
    let s = createStaircase(TRAINING_STAIRCASE)
    for (let i = 0; i < 3000; i++) s = recordAnswer(s, listener.respond(s.level, rng))
    expect(percentCorrect(s, 2000)).toBeGreaterThan(0.74)
    expect(percentCorrect(s, 2000)).toBeLessThan(0.84)
    expect(threshold(s)).toBeGreaterThan(14)
    expect(threshold(s)).toBeLessThan(28)
  })
})
