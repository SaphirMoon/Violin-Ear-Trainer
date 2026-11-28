import { describe, expect, it } from 'vitest'
import {
  DRONE_INTERVALS_MVP,
  INTERVALS,
  intervalCents,
  intervalRatio,
  type IntervalName,
} from './intervals'

const NAMES = Object.keys(INTERVALS) as IntervalName[]

describe('intervalRatio', () => {
  it('gives equal-tempered ratios', () => {
    expect(intervalRatio('P1', 'equal')).toBe(1)
    expect(intervalRatio('P8', 'equal')).toBe(2)
    expect(intervalRatio('P5', 'equal')).toBeCloseTo(1.498307, 6)
  })

  it('gives just ratios', () => {
    expect(intervalRatio('P1', 'just')).toBe(1)
    expect(intervalRatio('P8', 'just')).toBe(2)
    expect(intervalRatio('P5', 'just')).toBe(1.5)
    expect(intervalRatio('M3', 'just')).toBe(1.25)
  })
})

describe('intervalCents', () => {
  it('equal temperament is 100 cents per semitone', () => {
    for (const name of NAMES) {
      expect(intervalCents(name, 'equal')).toBeCloseTo(INTERVALS[name].semitones * 100, 9)
    }
  })

  it('equal fifth is about 1.955 cents narrower than a pure fifth', () => {
    const diff = intervalCents('P5', 'equal') - intervalCents('P5', 'just')
    expect(diff).toBeCloseTo(-1.955, 3)
  })

  it('just major third is about 13.7 cents flat of equal', () => {
    expect(intervalCents('M3', 'just')).toBeCloseTo(386.31, 2)
  })

  it('just ratios stay within 20 cents of equal temperament', () => {
    for (const name of NAMES) {
      const diff = intervalCents(name, 'just') - intervalCents(name, 'equal')
      expect(Math.abs(diff), name).toBeLessThan(20)
    }
  })

  it('unison and octave are identical in both systems', () => {
    for (const name of ['P1', 'P8'] as const) {
      expect(intervalCents(name, 'just')).toBeCloseTo(intervalCents(name, 'equal'), 9)
    }
  })
})

describe('DRONE_INTERVALS_MVP', () => {
  it('covers unison, octave and fifth (FR-IN-01)', () => {
    expect(DRONE_INTERVALS_MVP).toEqual(['P1', 'P8', 'P5'])
  })
})
