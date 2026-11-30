import { describe, expect, it } from 'vitest'
import { cents } from '../theory/pitch'
import {
  CATCH_RATE,
  answerDiscrim,
  describeTrial,
  exaggeratedTones,
  makeDiscrimTrial,
  recentAccuracy,
  skillKey,
  startDiscrim,
  type DiscrimAnswer,
} from './discrimTraining'
import { mulberry32 } from './rng'
import { createStaircase, recordAnswer, TRAINING_STAIRCASE } from './staircase'

describe('makeDiscrimTrial', () => {
  it('higher/lower trials never repeat a tone', () => {
    const rng = mulberry32(1)
    for (let i = 0; i < 200; i++) {
      const t = makeDiscrimTrial('higher-lower', 12, 440, rng)
      expect(t.catch).toBe(false)
      expect(['higher', 'lower']).toContain(t.correctAnswer)
      expect(Math.abs(t.deviationCents)).toBe(12)
    }
  })

  it('same/different has about 20 % identical catch trials (FR-DI-02)', () => {
    const rng = mulberry32(2)
    const trials = Array.from({ length: 4000 }, () =>
      makeDiscrimTrial('same-different', 15, 440, rng),
    )
    const catches = trials.filter((t) => t.catch)
    expect(catches.length / trials.length).toBeCloseTo(CATCH_RATE, 1)
    for (const c of catches) {
      expect(c.targetHz).toBe(c.referenceHz)
      expect(c.correctAnswer).toBe('same')
    }
    for (const t of trials.filter((x) => !x.catch)) {
      expect(t.correctAnswer).toBe('different')
      expect(Math.abs(cents(t.targetHz, t.referenceHz))).toBeCloseTo(15, 9)
    }
  })
})

describe('practice flow (FR-DI-04)', () => {
  it('uses a 3-down/1-up staircase that resumes from saved state', () => {
    const fresh = startDiscrim('higher-lower', 'sine', 440, mulberry32(3))
    expect(fresh.staircase.config.nDown).toBe(3)
    expect(fresh.staircase.level).toBe(50)

    let saved = createStaircase(TRAINING_STAIRCASE)
    for (let i = 0; i < 6; i++) saved = recordAnswer(saved, true)
    const resumed = startDiscrim('higher-lower', 'sine', 440, mulberry32(3), saved)
    expect(resumed.staircase.level).toBeCloseTo(saved.level, 9)
    expect(Math.abs(resumed.current.deviationCents)).toBeCloseTo(saved.level, 9)
  })

  it('moves the staircase on normal trials but not on catch trials', () => {
    const rng = mulberry32(5)
    let s = startDiscrim('same-different', 'violin', 440, rng)
    let sawCatch = false
    for (let i = 0; i < 60; i++) {
      const before = s.staircase.trials.length
      const wasCatch = s.current.catch
      const answer: DiscrimAnswer = wasCatch ? 'different' : 'different'
      const step = answerDiscrim(s, answer, rng)
      expect(step.correct).toBe(!wasCatch)
      expect(step.state.staircase.trials.length).toBe(wasCatch ? before : before + 1)
      if (wasCatch) sawCatch = true
      s = step.state
    }
    expect(sawCatch).toBe(true)
    expect(s.falseAlarms).toBe(s.catchTrials)
    expect(s.catchTrials).toBeGreaterThan(0)
  })

  it('reports recent accuracy', () => {
    const rng = mulberry32(6)
    let s = startDiscrim('higher-lower', 'sine', 440, rng)
    expect(recentAccuracy(s)).toBeNull()
    s = answerDiscrim(s, s.current.correctAnswer, rng).state
    expect(recentAccuracy(s)).toBe(1)
  })

  it('builds per-mode, per-timbre skill keys', () => {
    expect(skillKey('higher-lower', 'sine')).toBe('discrim:higher-lower:sine')
  })
})

describe('feedback (FR-DI-03)', () => {
  it('describes what was played', () => {
    const base = {
      referenceHz: 440,
      targetHz: 445,
      answer: 'higher' as const,
      mode: 'higher-lower' as const,
      gainsDb: [0, 0] as [number, number],
    }
    expect(
      describeTrial({ ...base, deviationCents: 18.4, catch: false, correctAnswer: 'higher' }),
    ).toBe('Âm thứ hai cao hơn 18 cent.')
    expect(
      describeTrial({ ...base, deviationCents: -6.25, catch: false, correctAnswer: 'lower' }),
    ).toBe('Âm thứ hai thấp hơn 6,3 cent.')
    expect(describeTrial({ ...base, deviationCents: 0, catch: true, correctAnswer: 'same' })).toBe(
      'Hai âm giống hệt nhau.',
    )
  })

  it('exaggerated replay plays ×3 then ×1', () => {
    const t = makeDiscrimTrial('higher-lower', 10, 440, mulberry32(7))
    const tones = exaggeratedTones(t, 'sine')
    expect(tones).toHaveLength(4)
    expect(cents(tones[1]!.hz, tones[0]!.hz)).toBeCloseTo(t.deviationCents * 3, 9)
    expect(tones[3]!.hz).toBe(t.targetHz)
    const offsets = tones.map((x) => x.offset!)
    expect([...offsets].sort((a, b) => a - b)).toEqual(offsets)
  })
})

describe('glide mode (FR-DI-06)', () => {
  it('slides up or down by the staircase level from a random start', () => {
    const rng = mulberry32(31)
    let up = 0
    for (let i = 0; i < 300; i++) {
      const t = makeDiscrimTrial('glide', 14, 440, rng)
      expect(t.catch).toBe(false)
      expect(Math.abs(cents(t.targetHz, t.referenceHz))).toBeCloseTo(14, 9)
      expect(t.correctAnswer).toBe(t.deviationCents > 0 ? 'higher' : 'lower')
      if (t.correctAnswer === 'higher') up++
    }
    expect(up / 300).toBeGreaterThan(0.4)
    expect(up / 300).toBeLessThan(0.6)
  })

  it('describes and exaggerates glides', () => {
    const t = { ...makeDiscrimTrial('glide', 8, 440, mulberry32(32)), deviationCents: -8 }
    expect(describeTrial(t)).toBe('Âm trượt xuống 8,0 cent.')
    const tones = exaggeratedTones(t, 'sine')
    expect(tones).toHaveLength(2)
    expect(tones[0]!.glide!.cents).toBe(-24)
    expect(tones[1]!.glide!.cents).toBe(-8)
    expect(tones[1]!.offset!).toBeGreaterThan(tones[0]!.duration)
  })
})
