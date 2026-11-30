import { describe, expect, it } from 'vitest'
import { nearestJust } from './justTuning'
import { hzFromCents, midiToHz } from './pitch'

const G3 = midiToHz(55)

describe('nearestJust (FR-AU-04)', () => {
  it('reads a pure major third over the drone as 0 cents', () => {
    const r = nearestJust(G3 * 2 * 1.25, G3) // B4: a pure major third, one octave up
    expect(r.interval).toBe('M3')
    expect(r.octaves).toBe(1)
    expect(r.cents).toBeCloseTo(0, 9)
  })

  it('shows an equal-tempered third as about 14 cents sharp', () => {
    const r = nearestJust(midiToHz(59), G3) // B3, equal temperament
    expect(r.interval).toBe('M3')
    expect(r.cents).toBeCloseTo(13.69, 2)
  })

  it('finds unisons and octaves, including notes just under an octave boundary', () => {
    expect(nearestJust(G3, G3)).toMatchObject({ interval: 'P1', octaves: 0 })
    const flatOctave = nearestJust(hzFromCents(G3 * 2, -10), G3)
    expect(flatOctave).toMatchObject({ interval: 'P1', octaves: 1 })
    expect(flatOctave.cents).toBeCloseTo(-10, 9)
  })

  it('reads fifths below the drone too', () => {
    const r = nearestJust((G3 / 2) * 1.5, G3)
    expect(r).toMatchObject({ interval: 'P5', octaves: -1 })
    expect(r.cents).toBeCloseTo(0, 9)
  })

  it('rejects invalid input', () => {
    expect(() => nearestJust(0, G3)).toThrow(RangeError)
  })
})
