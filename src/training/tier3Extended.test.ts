import { describe, expect, it } from 'vitest'
import { INTERVALS } from '../theory/intervals'
import { cents, midiToHz } from '../theory/pitch'
import {
  IDENT_TUNE_STAIRCASE,
  answerIdentTune,
  degreeReferenceHz,
  identTones,
  makeIdentTrial,
  makeIdentTuneTrial,
} from './identification'
import {
  DIRECTION_LABELS,
  INTERVAL_ID_SETS,
  intervalTones,
  makeIntervalTrial,
  shortIntervalName,
} from './intervalId'
import { mulberry32 } from './rng'
import { itemWeights, weightedPick } from './spaced'

describe('spaced repetition (FR-ID-05)', () => {
  it('weights items by recent errors and introduces unseen items', () => {
    const w = itemWeights(
      [1, 2, 3],
      [
        { item: 1, correct: true },
        { item: 1, correct: true },
        { item: 2, correct: false },
        { item: 2, correct: true },
      ],
    )
    expect(w.get(1)).toBe(1)
    expect(w.get(2)).toBe(2.5)
    expect(w.get(3)).toBe(2)
  })

  it('only looks at the last answers of each item', () => {
    const history = [
      ...Array.from({ length: 8 }, () => ({ item: 'a', correct: false })),
      ...Array.from({ length: 8 }, () => ({ item: 'a', correct: true })),
    ]
    expect(itemWeights(['a'], history).get('a')).toBe(1)
  })

  it('picks in proportion to weight and honours the exclusion', () => {
    const rng = mulberry32(1)
    const weights = new Map([
      ['x', 1],
      ['y', 4],
    ])
    let y = 0
    for (let i = 0; i < 5000; i++) if (weightedPick(rng, ['x', 'y'], weights) === 'y') y++
    expect(y / 5000).toBeCloseTo(0.8, 1)
    expect(weightedPick(rng, ['x', 'y'], weights, 'y')).toBe('x')
    expect(weightedPick(rng, ['x'], weights, 'x')).toBe('x')
    expect(() => weightedPick(rng, [], weights)).toThrow(RangeError)
  })

  it('makes missed degrees come back more often', () => {
    const rng = mulberry32(2)
    const weights = new Map([[3, 10]] as [3, number][])
    let threes = 0
    for (let i = 0; i < 2000; i++)
      if (makeIdentTrial('G', rng, undefined, weights).degree === 3) threes++
    expect(threes / 2000).toBeGreaterThan(0.5)
  })
})

describe('interval identification (FR-ID-03)', () => {
  it('builds intervals of the right size inside first position', () => {
    const rng = mulberry32(3)
    for (let i = 0; i < 300; i++) {
      const t = makeIntervalTrial(INTERVAL_ID_SETS.all.intervals, 'up', rng)
      expect(t.highMidi - t.lowMidi).toBe(INTERVALS[t.interval].semitones)
      expect(t.lowMidi).toBeGreaterThanOrEqual(55)
      expect(t.highMidi).toBeLessThanOrEqual(83)
    }
    expect(INTERVAL_ID_SETS.basic.intervals).toEqual(['M2', 'M3', 'P4', 'P5', 'P8'])
    expect(INTERVAL_ID_SETS.all.intervals).toHaveLength(12)
  })

  it('plays up, down or together', () => {
    const t = { interval: 'P5' as const, direction: 'up' as const, lowMidi: 62, highMidi: 69 }
    const up = intervalTones(t, 'violin', 440)
    expect(up.map((x) => x.hz)).toEqual([midiToHz(62), midiToHz(69)])
    expect(up[1]!.offset).toBeGreaterThan(up[0]!.duration)
    const down = intervalTones({ ...t, direction: 'down' }, 'violin', 440)
    expect(down.map((x) => x.hz)).toEqual([midiToHz(69), midiToHz(62)])
    const together = intervalTones({ ...t, direction: 'harmonic' }, 'violin', 440)
    expect(together.map((x) => x.offset)).toEqual([0, 0])
    expect(DIRECTION_LABELS.harmonic).toBe('Vang cùng lúc')
  })

  it('names intervals briefly', () => {
    expect(shortIntervalName('M3')).toBe('3 trưởng')
    expect(shortIntervalName('P5')).toBe('5 đúng')
    expect(shortIntervalName('TT')).toBe('4 tăng')
  })

  it('avoids repeating the previous interval', () => {
    const rng = mulberry32(4)
    for (let i = 0; i < 100; i++) {
      expect(makeIntervalTrial(['M3', 'P5'], 'down', rng, new Map(), 'M3').interval).toBe('P5')
    }
  })
})

describe('degree plus tuning (FR-ID-04)', () => {
  it('uses equal temperament with a cadence and just ratios over a drone', () => {
    const third = { ...makeIdentTrial('G', mulberry32(5)), degree: 3 as const, midi: 71 }
    expect(degreeReferenceHz(third, 'cadence', 440)).toBeCloseTo(midiToHz(71), 9)
    const just = degreeReferenceHz(third, 'drone', 440)
    expect(cents(just, midiToHz(71))).toBeCloseTo(-13.69, 2)
  })

  it('offsets the note by −Δ, 0 or +Δ and scores both parts', () => {
    const rng = mulberry32(6)
    const seen = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const t = makeIdentTuneTrial('D', 20, 'arpeggio', 440, rng)
      expect(cents(t.targetHz, t.referenceHz)).toBeCloseTo(t.offsetCents, 9)
      expect(t.offsetCents).toBe(
        t.correctJudgement === 'flat' ? -20 : t.correctJudgement === 'sharp' ? 20 : 0,
      )
      seen.add(t.correctJudgement)
    }
    expect(seen.size).toBe(3)
    const t = makeIdentTuneTrial('A', 15, 'drone', 440, rng)
    expect(answerIdentTune(t, t.degree, t.correctJudgement)).toEqual({
      degreeCorrect: true,
      tuneCorrect: true,
      correct: true,
    })
    const wrongDegree = t.degree === 1 ? 2 : 1
    expect(answerIdentTune(t, wrongDegree, t.correctJudgement).correct).toBe(false)
    expect(IDENT_TUNE_STAIRCASE.startLevel).toBe(30)
  })

  it('plays the mistuned note, not the equal-tempered one', () => {
    const t = makeIdentTuneTrial('G', 25, 'cadence', 440, mulberry32(7))
    const { tones, targetIndex } = identTones(t, 'cadence', 440)
    expect(tones[targetIndex]!.hz).toBeCloseTo(t.targetHz, 9)
  })
})
