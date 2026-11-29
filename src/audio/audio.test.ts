import { describe, expect, it } from 'vitest'
import { hzFromCents } from '../theory/pitch'
import { estimateFrequency, maxStepRatio, rms } from './analysis'
import { DEFAULT_ENVELOPE, dbToGain, envelopePoints } from './envelope'
import { tonePair } from './synth'
import { COMPLEX_HARMONICS, TIMBRE_PARTIALS } from './timbres'

const SR = 48000

function harmonicTone(hz: number, seconds: number, harmonics = [1], phase = 0.3): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR))
  for (let n = 0; n < out.length; n++) {
    let x = 0
    harmonics.forEach((amp, i) => {
      x += amp * Math.sin((2 * Math.PI * hz * (i + 1) * n) / SR + phase * (i + 1))
    })
    out[n] = x
  }
  return out
}

describe('envelopePoints', () => {
  it('ramps from silence to peak and back to silence', () => {
    const pts = envelopePoints(1, 0.6, 0.8)
    expect(pts.map((p) => p.value)).toEqual([0, 0.8, 0.8, 0])
    expect(pts[0]!.time).toBe(1)
    expect(pts[1]!.time).toBeCloseTo(1 + DEFAULT_ENVELOPE.attack, 9)
    expect(pts[2]!.time).toBeCloseTo(1.6 - DEFAULT_ENVELOPE.release, 9)
    expect(pts[3]!.time).toBeCloseTo(1.6, 9)
  })

  it('shrinks attack and release for very short tones', () => {
    const pts = envelopePoints(0, 0.02, 1)
    expect(pts[1]!.time).toBeLessThanOrEqual(pts[2]!.time)
    expect(pts[3]!.time).toBeCloseTo(0.02, 9)
  })

  it('rejects non-positive durations', () => {
    expect(() => envelopePoints(0, 0, 1)).toThrow(RangeError)
  })

  it('converts decibels to gain', () => {
    expect(dbToGain(0)).toBe(1)
    expect(dbToGain(-6)).toBeCloseTo(0.501, 3)
    expect(dbToGain(20)).toBeCloseTo(10, 9)
  })
})

describe('tonePair (FR-DI-01)', () => {
  it('places two 600 ms tones 400 ms apart', () => {
    const [a, b] = tonePair(440, 450, 'sine')
    expect(a).toMatchObject({ hz: 440, duration: 0.6, offset: 0, timbre: 'sine' })
    expect(b).toMatchObject({ hz: 450, duration: 0.6, timbre: 'sine' })
    expect(b!.offset).toBeCloseTo(1.0, 9)
  })

  it('accepts custom timing and per-tone gain', () => {
    const [, b] = tonePair(440, 440, 'violin', { toneMs: 300, gapMs: 100, gainDb: [0, -2] })
    expect(b!.offset).toBeCloseTo(0.4, 9)
    expect(b!.gainDb).toBe(-2)
  })
})

describe('timbre data', () => {
  it('complex tone has 8 harmonics with 1/n amplitudes', () => {
    expect(COMPLEX_HARMONICS).toHaveLength(8)
    expect(COMPLEX_HARMONICS[3]).toBeCloseTo(0.25, 9)
  })

  it('sine has only the fundamental', () => {
    expect(TIMBRE_PARTIALS.sine).toBe(1)
  })
})

describe('estimateFrequency', () => {
  it('measures a sine to well under 0.5 cent', () => {
    for (const cents of [-37, 0, 12.5, 49]) {
      const hz = hzFromCents(440, cents)
      const est = estimateFrequency(harmonicTone(hz, 0.6), SR, hzFromCents(440, Math.round(cents)))
      expect(Math.abs(1200 * Math.log2(est / hz))).toBeLessThan(0.05)
    }
  })

  it('measures the fundamental of a harmonic tone', () => {
    const hz = 196.37
    const est = estimateFrequency(harmonicTone(hz, 0.8, [...COMPLEX_HARMONICS]), SR, 196, {
      from: 2400,
    })
    expect(Math.abs(1200 * Math.log2(est / hz))).toBeLessThan(0.1)
  })

  it('rejects signals that are too short', () => {
    expect(() => estimateFrequency(new Float32Array(100), SR, 440)).toThrow(RangeError)
  })
})

describe('rms and maxStepRatio', () => {
  it('computes RMS of a sine', () => {
    expect(rms(harmonicTone(440, 0.5))).toBeCloseTo(Math.SQRT1_2, 3)
    expect(rms(new Float32Array(0))).toBe(0)
  })

  it('flags a hard onset but not a smooth one', () => {
    const tone = harmonicTone(440, 0.2, [1], Math.PI / 2) // starts at its peak
    const hard = new Float32Array(tone.length + 100)
    hard.set(tone, 100)
    expect(maxStepRatio(hard, [95, 110], [2000, 4000])).toBeGreaterThan(5)

    const smooth = new Float32Array(hard)
    for (let i = 100; i < 820; i++) smooth[i]! *= (i - 100) / 720 // 15 ms ramp
    expect(maxStepRatio(smooth, [95, 820], [2000, 4000])).toBeLessThanOrEqual(1.05)
  })

  it('returns Infinity against a silent reference', () => {
    expect(maxStepRatio(new Float32Array(10), [0, 5], [5, 10])).toBe(Infinity)
  })
})
