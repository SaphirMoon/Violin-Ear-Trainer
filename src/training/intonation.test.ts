import { describe, expect, it } from 'vitest'
import { cents, midiToHz } from '../theory/pitch'
import {
  INTON_STAIRCASE,
  answerInton,
  beatsPerSecond,
  currentLevel,
  describeInton,
  droneRootsFor,
  makeIntonTrial,
  recentIntonAccuracy,
  skillKey,
  startInton,
} from './intonation'
import { JUDGEMENT_HINTS, JUDGEMENT_LABELS, judgementOf, judgementText } from './judgement'
import { mulberry32 } from './rng'
import { createStaircase, recordAnswer } from './staircase'

describe('judgementOf', () => {
  it('classifies with an inclusive tolerance', () => {
    expect(judgementOf(-12, 10)).toBe('flat')
    expect(judgementOf(-10, 10)).toBe('in-tune')
    expect(judgementOf(10, 10)).toBe('in-tune')
    expect(judgementOf(10.1, 10)).toBe('sharp')
    expect(JUDGEMENT_LABELS['in-tune']).toBe('Đúng')
    expect(JUDGEMENT_HINTS.flat).toBe('thấp hơn ♭')
    expect(judgementText('flat')).toBe('non (thấp hơn)')
    expect(judgementText('sharp')).toBe('già (cao hơn)')
    expect(judgementText('in-tune')).toBe('đúng')
  })
})

describe('makeIntonTrial (FR-IN-01)', () => {
  it('uses just ratios over open-string drones', () => {
    const rng = mulberry32(1)
    for (let i = 0; i < 300; i++) {
      const t = makeIntonTrial('P5', 15, 440, rng)
      expect(droneRootsFor('P5')).toContain(t.droneMidi)
      expect(t.droneHz).toBeCloseTo(midiToHz(t.droneMidi), 9)
      expect(t.inTuneHz / t.droneHz).toBeCloseTo(1.5, 12)
      expect(cents(t.targetHz, t.inTuneHz)).toBeCloseTo(t.offsetCents, 9)
    }
  })

  it('draws flat, in tune and sharp about one third each', () => {
    const rng = mulberry32(2)
    const counts = { flat: 0, 'in-tune': 0, sharp: 0 }
    for (let i = 0; i < 3000; i++) {
      const t = makeIntonTrial('P1', 20, 440, rng)
      counts[t.correctAnswer]++
      expect(t.offsetCents).toBe(
        t.correctAnswer === 'flat' ? -20 : t.correctAnswer === 'sharp' ? 20 : 0,
      )
    }
    for (const n of Object.values(counts)) expect(n / 3000).toBeCloseTo(1 / 3, 1)
  })

  it('falls back to default roots for other intervals', () => {
    expect(droneRootsFor('M3')).toEqual([55, 62, 69])
    expect(droneRootsFor('P1')).toContain(76)
  })
})

describe('adaptive Δ per interval (FR-IN-02)', () => {
  it('keeps a separate staircase per interval starting at 30 cents', () => {
    const rng = mulberry32(3)
    let s = startInton(['P1', 'P5'], 'complex', 440, rng)
    expect(currentLevel(s, 'P1')).toBe(INTON_STAIRCASE.startLevel)
    for (let i = 0; i < 60; i++) {
      const step = answerInton(s, s.current.correctAnswer, rng)
      expect(step.correct).toBe(true)
      s = step.state
    }
    expect(currentLevel(s, 'P1')).toBeLessThan(30)
    expect(currentLevel(s, 'P5')).toBeLessThan(30)
    expect(s.staircases.P1!.trials.length + s.staircases.P5!.trials.length).toBe(60)
    expect(recentIntonAccuracy(s)).toBe(1)
  })

  it('resumes saved levels and rejects an empty selection', () => {
    let saved = createStaircase(INTON_STAIRCASE)
    for (let i = 0; i < 3; i++) saved = recordAnswer(saved, true)
    const s = startInton(['P8'], 'violin', 440, mulberry32(4), { P8: saved })
    expect(currentLevel(s, 'P8')).toBeCloseTo(20, 9)
    expect(Math.abs(s.current.offsetCents)).toSatisfy(
      (v: number) => v === 0 || Math.abs(v - 20) < 1e-9,
    )
    expect(recentIntonAccuracy(startInton(['P1'], 'violin', 440, mulberry32(4)))).toBeNull()
    expect(() => startInton([], 'violin', 440, mulberry32(4))).toThrow(RangeError)
  })

  it('scores wrong answers and builds skill keys', () => {
    const rng = mulberry32(5)
    const s = startInton(['P1'], 'complex', 440, rng)
    const wrong = s.current.correctAnswer === 'flat' ? 'sharp' : 'flat'
    expect(answerInton(s, wrong, rng).correct).toBe(false)
    expect(skillKey('P5')).toBe('inton:P5')
  })
})

describe('feedback (FR-IN-03)', () => {
  const trial = (offsetCents: number, interval: 'P1' | 'P5' = 'P1') => {
    const t = makeIntonTrial(interval, Math.abs(offsetCents) || 10, 440, mulberry32(9))
    const inTuneHz = t.droneHz * (interval === 'P5' ? 1.5 : 1)
    return {
      ...t,
      inTuneHz,
      offsetCents,
      targetHz: inTuneHz * 2 ** (offsetCents / 1200),
      correctAnswer: 'flat' as const,
    }
  }

  it('describes in-tune notes as beatless', () => {
    expect(describeInton(trial(0), 'complex')).toBe(
      'Nốt đè đúng đồng âm thuần: không có tiếng phách.',
    )
  })

  it('names direction, size and beat rate', () => {
    const t = trial(-18)
    const beats = beatsPerSecond(t, t.targetHz, 'complex')!
    expect(beats).toBeGreaterThan(0)
    expect(describeInton(t, 'complex')).toMatch(
      /^Nốt đè non \(thấp hơn\) 18 cent so với đồng âm thuần\. Nghe tiếng phách khoảng [\d,]+ lần\/giây\.$/,
    )
    expect(describeInton(trial(6.5), 'violin')).toContain('già (cao hơn) 6,5 cent')
  })

  it('warns that a sine fifth cannot beat', () => {
    const t = trial(12, 'P5')
    expect(beatsPerSecond(t, t.targetHz, 'sine')).toBeNull()
    expect(describeInton(t, 'sine')).toContain('không tạo phách')
  })
})

describe('tunerZone (FR-PL-04)', () => {
  it('uses ±5 / ±15 cent bands', async () => {
    const { tunerZone, TUNER_ZONE_COLORS } = await import('./judgement')
    expect(tunerZone(4.9)).toBe('good')
    expect(tunerZone(-5)).toBe('good')
    expect(tunerZone(-12)).toBe('close')
    expect(tunerZone(15)).toBe('close')
    expect(tunerZone(16)).toBe('off')
    expect(TUNER_ZONE_COLORS.good).toContain('in-tune')
  })
})

describe('extended intervals and sets (FR-IN-04)', () => {
  it('judges thirds, fourths and sixths by just ratios over open-string drones', async () => {
    const { INTON_SETS } = await import('./intonation')
    const rng = mulberry32(21)
    const ratios = { P4: 4 / 3, M3: 5 / 4, m3: 6 / 5, M6: 5 / 3 } as const
    for (const interval of INTON_SETS.extended.intervals) {
      const t = makeIntonTrial(interval, 10, 440, rng)
      expect(t.inTuneHz / t.droneHz).toBeCloseTo(ratios[interval as keyof typeof ratios], 12)
      expect(beatsPerSecond(t, t.targetHz, 'complex')).not.toBeNull()
    }
  })

  it('resonance set uses all four open strings with unison and octave', async () => {
    const { INTON_SETS, OPEN_STRINGS } = await import('./intonation')
    const rng = mulberry32(22)
    let s = startInton(
      INTON_SETS.resonance.intervals,
      'violin',
      440,
      rng,
      {},
      INTON_SETS.resonance.roots,
    )
    const roots = new Set<number>()
    for (let i = 0; i < 80; i++) {
      expect(['P1', 'P8']).toContain(s.current.interval)
      roots.add(s.current.droneMidi)
      s = answerInton(s, s.current.correctAnswer, rng).state
    }
    expect([...roots].sort()).toEqual([...OPEN_STRINGS])
    expect(INTON_SETS.all.intervals).toHaveLength(7)
  })
})
