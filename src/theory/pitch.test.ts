import { describe, expect, it } from 'vitest'
import { cents, hzFromCents, hzToMidi, midiToHz } from './pitch'

describe('cents', () => {
  it('measures octaves and small offsets', () => {
    expect(cents(880, 440)).toBe(1200)
    expect(cents(440, 880)).toBe(-1200)
    expect(cents(440, 440)).toBe(0)
    expect(cents(441, 440)).toBeCloseTo(3.9302, 4)
  })

  it('round-trips with hzFromCents to within 1e-9 cent', () => {
    for (let c = -2400; c <= 2400; c += 37.3) {
      const hz = hzFromCents(440, c)
      expect(Math.abs(cents(hz, 440) - c)).toBeLessThan(1e-9)
    }
  })

  it('rejects non-positive or non-finite frequencies', () => {
    expect(() => cents(0, 440)).toThrow(RangeError)
    expect(() => cents(440, -1)).toThrow(RangeError)
    expect(() => cents(Number.NaN, 440)).toThrow(RangeError)
    expect(() => hzFromCents(440, Number.POSITIVE_INFINITY)).toThrow(RangeError)
    expect(() => hzFromCents(0, 10)).toThrow(RangeError)
  })
})

describe('midiToHz / hzToMidi', () => {
  it('anchors A4 to the configured concert pitch', () => {
    expect(midiToHz(69)).toBe(440)
    expect(midiToHz(69, 442)).toBe(442)
    expect(midiToHz(81, 442)).toBe(884)
  })

  it('matches reference equal-tempered frequencies at A4 = 440', () => {
    expect(midiToHz(55)).toBeCloseTo(195.9977, 4) // G3, violin open G string
    expect(midiToHz(60)).toBeCloseTo(261.6256, 4) // C4
    expect(midiToHz(76)).toBeCloseTo(659.2551, 4) // E5, open E string
    expect(midiToHz(100)).toBeCloseTo(2637.0205, 4) // E7
  })

  it('inverts midiToHz, including fractional notes', () => {
    for (const m of [21, 55, 60.5, 69, 88.25, 100]) {
      expect(hzToMidi(midiToHz(m, 442), 442)).toBeCloseTo(m, 10)
    }
  })

  it('rejects invalid concert pitch', () => {
    expect(() => midiToHz(69, 0)).toThrow(RangeError)
    expect(() => hzToMidi(440, Number.NaN)).toThrow(RangeError)
  })
})
