import { describe, expect, it } from 'vitest'
import { beatRate } from './beats'
import { intervalRatio } from './intervals'
import { hzFromCents } from './pitch'

describe('beatRate', () => {
  it('unison beats at the frequency difference', () => {
    expect(beatRate(440, 441, 'P1')).toEqual({ rate: 1, lowerPartial: 1, upperPartial: 1 })
    expect(beatRate(441, 440, 'P1').rate).toBe(1)
  })

  it('octave compares the 2nd partial of the lower tone with the upper fundamental', () => {
    expect(beatRate(220, 441, 'P8')).toEqual({ rate: 1, lowerPartial: 2, upperPartial: 1 })
  })

  it('a pure fifth does not beat; an equal-tempered fifth beats slowly', () => {
    expect(beatRate(220, 330, 'P5').rate).toBe(0)
    const et = beatRate(220, 220 * intervalRatio('P5', 'equal'), 'P5')
    expect(et.rate).toBeCloseTo(0.7449, 4)
    expect([et.lowerPartial, et.upperPartial]).toEqual([3, 2])
  })

  it('a unison 10 cents sharp at A4 beats about 2.5 times per second', () => {
    expect(beatRate(440, hzFromCents(440, 10), 'P1').rate).toBeCloseTo(2.5489, 4)
  })

  it('rejects invalid frequencies', () => {
    expect(() => beatRate(0, 440, 'P1')).toThrow(RangeError)
    expect(() => beatRate(440, Number.NaN, 'P1')).toThrow(RangeError)
    expect(() => beatRate(440, Number.POSITIVE_INFINITY, 'P1')).toThrow(RangeError)
  })
})
