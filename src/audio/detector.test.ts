import { describe, expect, it } from 'vitest'
import { noteToMidi } from '../theory/notes'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { mulberry32 } from '../training/rng'
import { PitchTracker, median, rmsDb, trackSignal } from './detector'
import { encodeWav16, parseWav } from './wav'

const SR = 48000

/** Bowed-string-like test signal: many harmonics, optional vibrato and noise. */
function violinLike(
  hz: number,
  seconds: number,
  { vibratoCents = 0, vibratoHz = 5.5, noise = 0, harmonics = 12, seed = 1 } = {},
): Float32Array {
  const rng = mulberry32(seed)
  const out = new Float32Array(Math.round(seconds * SR))
  let phase = 0
  for (let n = 0; n < out.length; n++) {
    const t = n / SR
    const f = hz * 2 ** ((vibratoCents * Math.sin(2 * Math.PI * vibratoHz * t)) / 1200)
    phase += (2 * Math.PI * f) / SR
    let x = 0
    // Band-limited like a real recording: no partials above Nyquist.
    for (let k = 1; k <= harmonics && k * f < SR / 2 - 1000; k++) x += Math.sin(k * phase) / k
    out[n] = 0.3 * x + noise * (rng() * 2 - 1)
  }
  return out
}

function medianErrorCents(signal: Float32Array, expectedHz: number, skip = 0.1): number {
  const results = trackSignal(signal, { sampleRate: SR })
  const cents = results
    .filter((r) => r.time > skip && r.frame.hz !== null)
    .map((r) => 1200 * Math.log2(r.frame.hz! / expectedHz))
  expect(cents.length).toBeGreaterThan(10)
  return median(cents)
}

describe('PitchTracker accuracy (FR-PL-01: ≤ ±3 cents on held notes)', () => {
  it.each([
    ['G3', 0],
    ['D4', 7],
    ['A4', -12],
    ['E5', 23],
    ['A6', -4],
    ['E7', 0],
  ])('%s %i cents, rich harmonics', (note, offset) => {
    const hz = hzFromCents(midiToHz(noteToMidi(note)), offset)
    expect(Math.abs(medianErrorCents(violinLike(hz, 1), hz))).toBeLessThanOrEqual(3)
  })

  it('finds the centre of a ±20-cent, 5.5 Hz vibrato', () => {
    const hz = 440
    const err = medianErrorCents(violinLike(hz, 2, { vibratoCents: 20 }), hz)
    expect(Math.abs(err)).toBeLessThanOrEqual(3)
  })

  it('copes with background noise', () => {
    const hz = 293.66
    const err = medianErrorCents(violinLike(hz, 1, { noise: 0.05, seed: 3 }), hz)
    expect(Math.abs(err)).toBeLessThanOrEqual(3)
  })
})

describe('PitchTracker gating', () => {
  it('ignores silence and quiet frames', () => {
    const t = new PitchTracker({ sampleRate: SR })
    const r = t.process(new Float32Array(2048))
    expect(r.hz).toBeNull()
    expect(r.rmsDb).toBe(-Infinity)
  })

  it('rejects white noise as unclear', () => {
    const rng = mulberry32(5)
    const noise = Float32Array.from({ length: 2048 }, () => rng() * 2 - 1)
    expect(new PitchTracker({ sampleRate: SR }).process(noise).hz).toBeNull()
  })

  it('rejects pitches outside the window', () => {
    const t = new PitchTracker({ sampleRate: SR })
    t.setRange(400, 480)
    const low = violinLike(196, 0.1)
    expect(t.process(low.subarray(0, 2048)).hz).toBeNull()
    const ok = violinLike(440, 0.1)
    expect(t.process(ok.subarray(0, 2048)).hz).toBeCloseTo(440, 0)
  })

  it('holds the octave through a brief octave error, then follows a real jump', () => {
    const t = new PitchTracker({ sampleRate: SR, maxHz: 3000 })
    const a4 = violinLike(440, 0.1).subarray(0, 2048)
    const a5 = violinLike(880, 0.1).subarray(0, 2048)
    expect(t.process(a4).hz).toBeCloseTo(440, 0)
    expect(t.process(a5).hz).toBeCloseTo(440, 0) // suppressed
    expect(t.process(a5).hz).toBeCloseTo(440, 0) // suppressed
    expect(t.process(a5).hz).toBeCloseTo(880, 0) // confirmed
  })

  it('computes frame level and medians', () => {
    expect(rmsDb(Float32Array.from({ length: 100 }, () => 0.5))).toBeCloseTo(-6.02, 2)
    expect(median([3, 1, 2])).toBe(2)
    expect(median([4, 1, 2, 3])).toBe(2.5)
    expect(median([])).toBeNaN()
  })
})

describe('WAV round trip', () => {
  it('encodes and parses 16-bit mono', () => {
    const tone = violinLike(440, 0.05)
    const parsed = parseWav(encodeWav16(tone, SR))
    expect(parsed.sampleRate).toBe(SR)
    expect(parsed.channels).toHaveLength(1)
    expect(parsed.channels[0]!.length).toBe(tone.length)
    expect(Math.abs(parsed.channels[0]![100]! - tone[100]!)).toBeLessThan(1e-4)
  })

  it('rejects non-WAV data', () => {
    expect(() => parseWav(new ArrayBuffer(16))).toThrow(SyntaxError)
  })
})
