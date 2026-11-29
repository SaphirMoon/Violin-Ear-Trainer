import { describe, expect, it } from 'vitest'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { analyseHeldNote, type TraceSample } from './heldNote'
import {
  NOTE_SET_LABELS,
  PLAY_NOTE_SETS,
  calibration,
  droneTonic,
  makeTarget,
  pickTarget,
  scoreTake,
  targetNotes,
} from './playJudge'
import { mulberry32 } from './rng'

const FPS = 47

/** A trace: optional silence, a scooped attack, a held part with vibrato, then silence. */
function trace({
  reference = 440,
  centre = 0,
  attackCents = -40,
  vibrato = 0,
  lead = 0.3,
  hold = 1.5,
  tail = 0.3,
}: Partial<
  Record<'reference' | 'centre' | 'attackCents' | 'vibrato' | 'lead' | 'hold' | 'tail', number>
> = {}) {
  const out: TraceSample[] = []
  const total = lead + hold + tail
  for (let i = 0; i < total * FPS; i++) {
    const t = i / FPS
    if (t < lead || t > lead + hold) {
      out.push({ t, hz: null })
      continue
    }
    const dt = t - lead
    const scoop = dt < 0.12 ? attackCents * (1 - dt / 0.12) : 0
    const c = centre + scoop + vibrato * Math.sin(2 * Math.PI * 5.5 * dt)
    out.push({ t, hz: hzFromCents(reference, c) })
  }
  return out
}

describe('analyseHeldNote (FR-PL-02)', () => {
  it('measures a steady note and skips the attack scoop', () => {
    const r = analyseHeldNote(trace({ centre: -12 }), 440)!
    expect(r.medianCents).toBeCloseTo(-12, 6)
    expect(r.onset).toBeCloseTo(0.3, 1)
    expect(r.end - r.onset).toBeCloseTo(1.5, 1)
    expect(r.trace[0]![1]).toBeLessThan(-30) // the scoop is in the trace…
  })

  it('takes the centre of a ±25-cent vibrato', () => {
    const r = analyseHeldNote(trace({ centre: 8, vibrato: 25 }), 440)!
    expect(Math.abs(r.medianCents - 8)).toBeLessThan(2)
  })

  it('bridges brief dropouts but splits real gaps, keeping the longest note', () => {
    const samples = trace({ centre: 5, hold: 1.2 })
    // a 60 ms dropout in the middle is bridged
    for (const s of samples) if (s.t > 0.9 && s.t < 0.96) s.hz = null
    expect(
      analyseHeldNote(samples, 440)!.end - analyseHeldNote(samples, 440)!.onset,
    ).toBeGreaterThan(1)

    const short = trace({ centre: 30, hold: 0.4, tail: 0.5 })
    const long = trace({ centre: -3, hold: 1.0, lead: 0 }).map((s) => ({ ...s, t: s.t + 1.4 }))
    expect(analyseHeldNote([...short, ...long], 440)!.medianCents).toBeCloseTo(-3, 6)
  })

  it('returns null when nothing is held long enough', () => {
    expect(analyseHeldNote([], 440)).toBeNull()
    expect(analyseHeldNote(trace({ hold: 0.15 }), 440)).toBeNull()
    expect(analyseHeldNote(trace({ hold: 0 }), 440)).toBeNull()
  })
})

describe('target notes (FR-PL-03)', () => {
  it('offers open strings and first-position key notes', () => {
    expect(PLAY_NOTE_SETS).toEqual(['open', 'G', 'D', 'A'])
    expect(NOTE_SET_LABELS.open).toBe('Dây buông')
    expect(targetNotes('open', false)).toEqual([55, 62, 69, 76])
    const g = targetNotes('G', false)
    expect(g[0]).toBe(55)
    expect(g).toContain(66) // F♯4
    expect(g).not.toContain(65) // F natural
    expect(Math.max(...g)).toBeLessThanOrEqual(83)
  })

  it('with a drone keeps only unison, octave and fifth over the tonic', () => {
    expect(droneTonic('D')).toBe(62) // D4 (D3 is below the violin)
    expect(droneTonic('G')).toBe(55)
    expect(droneTonic('open')).toBe(55)
    expect(targetNotes('D', true)).toEqual([62, 69, 74, 81])
    expect(targetNotes('open', true)).toEqual([55, 62])
  })

  it('references just ratios over the drone, equal temperament without', () => {
    expect(makeTarget(69, 440).referenceHz).toBe(440)
    const fifth = makeTarget(69, 440, 62)
    expect(fifth.droneInterval).toBe('P5')
    expect(fifth.referenceHz).toBeCloseTo(midiToHz(62) * 1.5, 9)
    const twelfth = makeTarget(81, 440, 62)
    expect(twelfth.referenceHz).toBeCloseTo(midiToHz(62) * 3, 9)
    expect(makeTarget(62, 440, 62).droneInterval).toBe('P1')
    expect(makeTarget(74, 442, 62)).toMatchObject({ droneInterval: 'P8' })
  })

  it('does not repeat the previous note when there is a choice', () => {
    const rng = mulberry32(1)
    let prev: number | undefined
    for (let i = 0; i < 50; i++) {
      const t = pickTarget('A', false, 440, rng, prev)
      expect(t.midi).not.toBe(prev)
      prev = t.midi
    }
    expect(pickTarget('open', true, 440, rng).droneHz).toBeCloseTo(midiToHz(55), 9)
  })
})

describe('scoring and calibration', () => {
  it('compares the self-judgement with the measurement', () => {
    expect(scoreTake('in-tune', -4, 10)).toEqual({
      selfJudgement: 'in-tune',
      actualJudgement: 'in-tune',
      matched: true,
      medianCents: -4,
    })
    expect(scoreTake('in-tune', -14, 10).actualJudgement).toBe('flat')
    expect(scoreTake('sharp', 12, 10).matched).toBe(true)
  })

  it('computes the share of matched takes', () => {
    expect(calibration([])).toBeNull()
    expect(
      calibration([{ matched: true }, { matched: false }, { matched: true }, { matched: true }]),
    ).toBe(0.75)
  })
})
