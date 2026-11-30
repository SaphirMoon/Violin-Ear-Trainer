import { intervalRatio, type IntervalName } from '../theory/intervals'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { droneRootsFor } from './intonation'
import { pick, uniform, type Rng } from './rng'

/**
 * FR-IN-05: the overlaid note starts mistuned and the player drags a slider until it locks
 * with the drone, like adjusting a finger on the string. The slider's centre is not the answer:
 * each trial hides a random starting offset.
 */
export const SLIDER_RANGE_CENTS = 60
const START_MIN = 15
const START_MAX = 45

export interface SliderTrial {
  interval: IntervalName
  droneMidi: number
  droneHz: number
  /** Pure interval over the drone. */
  inTuneHz: number
  /** Mistuning when the slider is at 0. */
  startOffsetCents: number
}

export function makeSliderTrial(
  intervals: readonly IntervalName[],
  a4Hz: number,
  rng: Rng,
  roots?: readonly number[],
): SliderTrial {
  const interval = pick(rng, intervals)
  const droneMidi = pick(rng, roots ?? droneRootsFor(interval))
  const droneHz = midiToHz(droneMidi, a4Hz)
  const size = uniform(rng, START_MIN, START_MAX)
  return {
    interval,
    droneMidi,
    droneHz,
    inTuneHz: droneHz * intervalRatio(interval, 'just'),
    startOffsetCents: rng() < 0.5 ? -size : size,
  }
}

/** Deviation from the pure interval for a slider position, in cents. */
export function sliderOffset(trial: SliderTrial, sliderCents: number): number {
  return trial.startOffsetCents + sliderCents
}

export function sliderHz(trial: SliderTrial, sliderCents: number): number {
  return hzFromCents(trial.inTuneHz, sliderOffset(trial, sliderCents))
}

export type SliderGrade = 'excellent' | 'good' | 'off'

export const SLIDER_GRADE_LABELS: Readonly<Record<SliderGrade, string>> = {
  excellent: 'Rất sát',
  good: 'Gần đúng',
  off: 'Còn lệch',
}

/** ≤ 3 cents: excellent; ≤ 8: good; otherwise still off. */
export function gradeSlider(finalOffsetCents: number): SliderGrade {
  const abs = Math.abs(finalOffsetCents)
  if (abs <= 3) return 'excellent'
  if (abs <= 8) return 'good'
  return 'off'
}
