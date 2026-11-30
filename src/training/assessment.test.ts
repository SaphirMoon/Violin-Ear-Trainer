import { describe, expect, it } from 'vitest'
import { cents, midiToHz } from '../theory/pitch'
import { REGISTERS } from '../theory/ranges'
import {
  answerAssessment,
  assessmentProgress,
  assessmentResult,
  startAssessment,
  thresholdBand,
} from './assessment'
import { correctedReactionMs, makePairTrial } from './discrimination'
import { mulberry32 } from './rng'
import { createSimulatedListener } from './simulatedListener'

describe('makePairTrial', () => {
  it('keeps the reference inside the register and the target at ±level cents', () => {
    const rng = mulberry32(1)
    const reg = REGISTERS['D4-A4']
    let higher = 0
    const gains: number[] = []
    for (let i = 0; i < 500; i++) {
      const t = makePairTrial(reg, 25, 440, rng)
      expect(t.referenceHz).toBeGreaterThanOrEqual(midiToHz(reg.low) - 1e-9)
      expect(t.referenceHz).toBeLessThanOrEqual(midiToHz(reg.high) + 1e-9)
      expect(Math.abs(cents(t.targetHz, t.referenceHz))).toBeCloseTo(25, 9)
      expect(t.deviationCents).toBe(t.answer === 'higher' ? 25 : -25)
      if (t.answer === 'higher') higher++
      gains.push(...t.gainsDb)
    }
    expect(higher / 500).toBeGreaterThan(0.42)
    expect(gains.every((g) => g >= -2 && g <= 2)).toBe(true)
    expect(Math.max(...gains) - Math.min(...gains)).toBeGreaterThan(3)
    expect(higher / 500).toBeLessThan(0.58)
  })

  it('follows the concert pitch', () => {
    const t = makePairTrial({ low: 69, high: 69 }, 10, 442, mulberry32(2))
    expect(t.referenceHz).toBeCloseTo(442, 9)
  })
})

describe('correctedReactionMs', () => {
  it('subtracts output latency and never goes negative', () => {
    expect(correctedReactionMs(900, 150)).toBe(750)
    expect(correctedReactionMs(100, 300)).toBe(0)
  })
})

describe('assessment flow (FR-AS-01..03)', () => {
  it('starts at 50 cents in the chosen register', () => {
    const s = startAssessment('violin', 'A4-E5', 440, mulberry32(3))
    expect(s.staircase.level).toBe(50)
    expect(Math.abs(s.current.deviationCents)).toBe(50)
    expect(assessmentProgress(s)).toBe(0)
  })

  it('scores answers and runs to completion with a simulated listener', () => {
    const rng = mulberry32(4)
    const listener = createSimulatedListener({ trueThreshold: 20, slope: 3 })
    let s = startAssessment('sine', 'G3-D4', 440, rng)
    let done = false
    let steps = 0
    while (!done) {
      const trial = s.current
      const correct = listener.respond(Math.abs(trial.deviationCents), rng)
      const wrong = trial.answer === 'higher' ? 'lower' : 'higher'
      const step = answerAssessment(s, correct ? trial.answer : wrong, rng)
      expect(step.correct).toBe(correct)
      expect(step.trial).toBe(trial)
      expect(step.levelCents).toBe(Math.abs(trial.deviationCents))
      s = step.state
      done = step.done
      steps++
      expect(assessmentProgress(s)).toBeLessThanOrEqual(1)
    }
    const result = assessmentResult(s)
    expect(result.trialCount).toBe(steps)
    expect(steps).toBeLessThanOrEqual(80)
    expect(result.thresholdCents).toBeGreaterThan(8)
    expect(result.thresholdCents).toBeLessThan(50)
    expect(assessmentProgress(s)).toBe(1)
  })
})

describe('thresholdBand', () => {
  it('maps thresholds to the reference levels', () => {
    expect(thresholdBand(3)).toContain('chuyên nghiệp')
    expect(thresholdBand(12)).toContain('có luyện')
    expect(thresholdBand(28)).toContain('chưa luyện')
    expect(thresholdBand(70)).toContain('luyện thêm')
  })
})
