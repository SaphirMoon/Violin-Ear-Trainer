import { describe, expect, it } from 'vitest'
import { cents } from '../theory/pitch'
import { mulberry32 } from './rng'
import {
  SLIDER_GRADE_LABELS,
  SLIDER_RANGE_CENTS,
  gradeSlider,
  makeSliderTrial,
  sliderHz,
  sliderOffset,
} from './sliderTuning'

describe('slider tuning (FR-IN-05)', () => {
  it('starts 15–45 cents off in either direction, reachable within the slider range', () => {
    const rng = mulberry32(1)
    let below = 0
    for (let i = 0; i < 400; i++) {
      const t = makeSliderTrial(['P5', 'M3'], 440, rng)
      const abs = Math.abs(t.startOffsetCents)
      expect(abs).toBeGreaterThanOrEqual(15)
      expect(abs).toBeLessThanOrEqual(45)
      expect(abs).toBeLessThan(SLIDER_RANGE_CENTS)
      if (t.startOffsetCents < 0) below++
    }
    expect(below / 400).toBeGreaterThan(0.4)
    expect(below / 400).toBeLessThan(0.6)
  })

  it('maps slider positions to pitch around the pure interval', () => {
    const t = makeSliderTrial(['P5'], 440, mulberry32(2))
    expect(t.inTuneHz / t.droneHz).toBeCloseTo(1.5, 12)
    expect(sliderOffset(t, -t.startOffsetCents)).toBe(0)
    expect(sliderHz(t, -t.startOffsetCents)).toBeCloseTo(t.inTuneHz, 9)
    expect(cents(sliderHz(t, 0), t.inTuneHz)).toBeCloseTo(t.startOffsetCents, 9)
  })

  it('respects custom drone roots', () => {
    const t = makeSliderTrial(['P1'], 440, mulberry32(3), [76])
    expect(t.droneMidi).toBe(76)
  })

  it('grades the final error', () => {
    expect(gradeSlider(-2.5)).toBe('excellent')
    expect(gradeSlider(7)).toBe('good')
    expect(gradeSlider(-12)).toBe('off')
    expect(SLIDER_GRADE_LABELS.good).toBe('Gần đúng')
  })
})
