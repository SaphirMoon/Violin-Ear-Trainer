import { describe, expect, it } from 'vitest'
import { MIN_BLOCK_MINUTES, adaptivePlan, tierWeakness, todayPlan, weakestTier } from './adaptive'
import {
  BIAS_THRESHOLD,
  MIN_ANSWERS,
  directionBias,
  falseAlarmBias,
  judgementBias,
  type JudgementAnswer,
} from './bias'
import { DEFAULT_SESSION_BLOCKS, totalMinutes } from './sessionPlan'

describe('tierWeakness and adaptivePlan (FR-SE-01 P1)', () => {
  it('treats missing evidence as medium and maps goals to 0', () => {
    expect(tierWeakness({})).toEqual({ 1: 0.5, 2: 0.5, 3: 0.5, 4: 0.5 })
    const strong = tierWeakness({
      tier1LevelCents: 8,
      tier2LevelCents: 9,
      tier3Accuracy: 0.97,
      tier4Calibration: 0.9,
    })
    expect(Object.values(strong)).toEqual([0, 0, 0, 0])
    const weak = tierWeakness({ tier1LevelCents: 60, tier3Accuracy: 0.3 })
    expect(weak[1]).toBe(1)
    expect(weak[3]).toBe(1)
  })

  it('keeps 13 minutes, at least 2 per tier, and leans to the weakest tier', () => {
    const plan = adaptivePlan({ 1: 0, 2: 1, 3: 0.2, 4: 0.2 })
    expect(totalMinutes(plan)).toBe(totalMinutes(DEFAULT_SESSION_BLOCKS))
    expect(plan.map((b) => b.tier)).toEqual([1, 2, 3, 4])
    expect(plan.every((b) => b.minutes >= MIN_BLOCK_MINUTES)).toBe(true)
    expect(plan[1]!.minutes).toBeGreaterThan(plan[0]!.minutes)
    expect(plan[1]!.minutes).toBe(Math.max(...plan.map((b) => b.minutes)))
  })

  it('falls back to an even split of spare time when nothing is weak', () => {
    expect(adaptivePlan({ 1: 0, 2: 0, 3: 0, 4: 0 })).toEqual(
      DEFAULT_SESSION_BLOCKS.map((b) => ({ ...b })),
    )
  })

  it('keeps the default plan without evidence or weakness', () => {
    expect(todayPlan({})).toEqual({ blocks: [...DEFAULT_SESSION_BLOCKS], focus: null })
    const strong = { tier1LevelCents: 5, tier2LevelCents: 8, tier3Accuracy: 1, tier4Calibration: 1 }
    expect(todayPlan(strong).focus).toBeNull()
    // A tier never practised counts as medium, so it gets attention.
    expect(todayPlan({ tier1LevelCents: 5, tier3Accuracy: 1 }).focus).toBe(2)
    const plan = todayPlan({ tier1LevelCents: 12, tier2LevelCents: 35, tier3Accuracy: 0.9 })
    expect(plan.focus).toBe(2)
    expect(totalMinutes(plan.blocks)).toBe(13)
  })

  it('names the weakest tier', () => {
    expect(weakestTier({ 1: 0.1, 2: 0.7, 3: 0.4, 4: 0.7 })).toBe(2)
  })
})

describe('answer biases (FR-PR-03)', () => {
  const answers = (
    n: number,
    correct: JudgementAnswer['correct'],
    answer: JudgementAnswer['answer'],
  ) => Array.from({ length: n }, () => ({ correct, answer }))

  it('flags in-tune notes called sharp too often', () => {
    const data = [
      ...answers(6, 'in-tune', 'sharp'),
      ...answers(1, 'in-tune', 'flat'),
      ...answers(5, 'in-tune', 'in-tune'),
      ...answers(10, 'flat', 'flat'),
    ]
    const found = judgementBias(data, 'Nghe phô')
    expect(found.map((f) => f.id)).toContain('Nghe phô:in-tune-as-sharp')
    expect(found[0]!.message).toContain('"Già" 50%')
  })

  it('flags an overall lean and stays quiet for balanced answers', () => {
    const lean = [...answers(12, 'in-tune', 'sharp'), ...answers(12, 'flat', 'sharp')]
    expect(judgementBias(lean, 'X').some((f) => f.id === 'X:lean-sharp')).toBe(true)
    const balanced = [
      ...answers(10, 'flat', 'flat'),
      ...answers(10, 'in-tune', 'in-tune'),
      ...answers(10, 'sharp', 'sharp'),
    ]
    expect(judgementBias(balanced, 'X')).toEqual([])
    expect(judgementBias(answers(5, 'in-tune', 'sharp'), 'X')).toEqual([])
    expect(BIAS_THRESHOLD).toBe(0.15)
  })

  it('flags a higher/lower lean only with enough answers', () => {
    const data = [
      ...Array.from({ length: 15 }, () => ({
        correct: 'lower' as const,
        answer: 'higher' as const,
      })),
      ...Array.from({ length: 15 }, () => ({
        correct: 'higher' as const,
        answer: 'higher' as const,
      })),
    ]
    expect(directionBias(data, 'Phân biệt')[0]!.message).toContain('"Cao hơn" 100%')
    expect(directionBias(data.slice(0, MIN_ANSWERS - 1), 'Phân biệt')).toEqual([])
  })

  it('flags false alarms on identical tones', () => {
    const catches = [
      ...Array.from({ length: 6 }, () => ({ answer: 'different' as const })),
      ...Array.from({ length: 6 }, () => ({ answer: 'same' as const })),
    ]
    expect(falseAlarmBias(catches, 'Giống/khác')[0]!.message).toContain('"Khác" 50%')
    expect(falseAlarmBias(catches.slice(6), 'Giống/khác')).toEqual([])
  })
})
