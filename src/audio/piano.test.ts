import { describe, expect, it } from 'vitest'
import { pianoDecay } from './piano'

describe('pianoDecay (FR-LS-02)', () => {
  it('rings longer in the bass than in the treble', () => {
    expect(pianoDecay(21)).toBeCloseTo(2.6)
    expect(pianoDecay(108)).toBeCloseTo(0.3)
    expect(pianoDecay(48)).toBeGreaterThan(pianoDecay(72))
    // Outside the keyboard it stays within those bounds.
    expect(pianoDecay(10)).toBeCloseTo(2.6)
    expect(pianoDecay(120)).toBeCloseTo(0.3)
  })
})
