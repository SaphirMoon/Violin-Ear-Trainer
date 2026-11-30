import { describe, expect, it } from 'vitest'
import { degreeOfMidi } from '../theory/keys'
import { midiToHz } from '../theory/pitch'
import {
  IDENT_KEYS,
  KEY_CONTEXT_LABELS,
  TARGET_S,
  accuracyByDegree,
  answerIdent,
  degreeName,
  identTonic,
  identTones,
  makeIdentTrial,
} from './identification'
import { mulberry32 } from './rng'

describe('makeIdentTrial (FR-ID-01, FR-ID-02)', () => {
  it('uses the curriculum keys G, D, A', () => {
    expect(IDENT_KEYS).toEqual(['G', 'D', 'A'])
  })

  it('places all seven degrees inside first position', () => {
    for (const key of IDENT_KEYS) {
      const tonic = identTonic(key)
      expect(tonic).toBeGreaterThanOrEqual(55)
      expect(tonic + 11).toBeLessThanOrEqual(83)
    }
  })

  it('draws diatonic degrees and never repeats the previous one', () => {
    const rng = mulberry32(1)
    let prev: ReturnType<typeof makeIdentTrial> | undefined
    const seen = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const t = makeIdentTrial('D', rng, prev?.degree)
      expect(degreeOfMidi('D', t.midi)).toBe(t.degree)
      expect(t.degree).not.toBe(prev?.degree)
      seen.add(t.degree)
      prev = t
    }
    expect(seen.size).toBe(7)
  })
})

describe('answers and labels', () => {
  it('scores degree answers', () => {
    const t = makeIdentTrial('G', mulberry32(2))
    expect(answerIdent(t, t.degree).correct).toBe(true)
    expect(answerIdent(t, t.degree === 1 ? 2 : 1).correct).toBe(false)
  })

  it('names degrees with the key signature', () => {
    expect(degreeName('G', 7, 'letter')).toBe('F♯')
    expect(degreeName('A', 3, 'solfege')).toBe('Đô♯')
    expect(degreeName('D', 1, 'solfege')).toBe('Rê')
  })

  it('reports accuracy per degree', () => {
    const t = (degree: 1 | 5) => ({ ...makeIdentTrial('G', mulberry32(3)), degree })
    const acc = accuracyByDegree([
      { correct: true, answer: 1, trial: t(1) },
      { correct: false, answer: 4, trial: t(5) },
      { correct: true, answer: 5, trial: t(5) },
    ])
    expect(acc[1]).toBe(1)
    expect(acc[5]).toBe(0.5)
    expect(acc[3]).toBeNull()
  })
})

describe('identTones', () => {
  const trial = { ...makeIdentTrial('G', mulberry32(4)), degree: 5 as const, midi: 74 }

  it('plays I–IV–V–I then the note for the cadence context', () => {
    const { tones, targetIndex } = identTones(trial, 'cadence', 440)
    expect(tones).toHaveLength(17) // 4 chords × 4 voices + the note
    expect(targetIndex).toBe(16)
    const target = tones[targetIndex]!
    expect(target.hz).toBeCloseTo(midiToHz(74), 9)
    expect(target.duration).toBe(TARGET_S)
    expect(target.offset!).toBeGreaterThan(tones[15]!.offset! + tones[15]!.duration)
  })

  it('plays the tonic arpeggio 1-3-5-8 before the note', () => {
    const { tones, targetIndex } = identTones(trial, 'arpeggio', 440)
    expect(tones).toHaveLength(5)
    expect(targetIndex).toBe(4)
    const steps = tones
      .slice(0, 4)
      .map((x) => Math.round(12 * Math.log2(x.hz / midiToHz(trial.tonicMidi))))
    expect(steps).toEqual([0, 4, 7, 12])
    expect(tones[4]!.offset!).toBeGreaterThan(tones[3]!.offset! + tones[3]!.duration)
    expect(KEY_CONTEXT_LABELS.arpeggio).toContain('1–3–5–8')
  })

  it('waits for the drone in the drone context and can skip the context', () => {
    expect(identTones(trial, 'drone', 440).tones).toHaveLength(1)
    expect(identTones(trial, 'drone', 440).tones[0]!.offset).toBe(1)
    const bare = identTones(trial, 'cadence', 442, { includeContext: false })
    expect(bare.tones).toHaveLength(1)
    expect(bare.tones[0]!.offset).toBe(0)
    expect(bare.tones[0]!.hz).toBeCloseTo(midiToHz(74, 442), 9)
  })
})
