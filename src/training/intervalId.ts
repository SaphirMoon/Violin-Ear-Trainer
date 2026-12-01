import type { ToneSpec } from '../audio/synth'
import type { Timbre } from '../audio/timbres'
import { INTERVALS, type IntervalName } from '../theory/intervals'
import { midiToHz } from '../theory/pitch'
import { randomInt, type Rng } from './rng'
import { weightedPick } from './spaced'

/** FR-ID-03: identify an interval played up, down or together. */
export type IntervalDirection = 'up' | 'down' | 'harmonic'

export const DIRECTION_LABELS: Readonly<Record<IntervalDirection, string>> = {
  up: 'Đi lên',
  down: 'Đi xuống',
  harmonic: 'Vang cùng lúc',
}

export type IntervalSetId = 'basic' | 'all'

export const INTERVAL_ID_SETS: Readonly<
  Record<IntervalSetId, { label: string; intervals: readonly IntervalName[] }>
> = {
  basic: {
    label: 'Cơ bản: 2, 3, 4, 5 trưởng/đúng và quãng 8',
    intervals: ['M2', 'M3', 'P4', 'P5', 'P8'],
  },
  all: {
    label: 'Đầy đủ: cả 12 quãng',
    intervals: ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'],
  },
}

/** Lower note range: first position, leaving room for an octave above (G3–B4). */
const LOW_RANGE = { low: 55, high: 71 }

export interface IntervalTrial {
  interval: IntervalName
  direction: IntervalDirection
  lowMidi: number
  highMidi: number
}

export function makeIntervalTrial(
  intervals: readonly IntervalName[],
  direction: IntervalDirection,
  rng: Rng,
  weights: ReadonlyMap<IntervalName, number> = new Map(),
  previous?: IntervalName,
): IntervalTrial {
  const interval = weightedPick(rng, intervals, weights, previous)
  const lowMidi = randomInt(rng, LOW_RANGE.low, LOW_RANGE.high)
  return { interval, direction, lowMidi, highMidi: lowMidi + INTERVALS[interval].semitones }
}

/** Equal-tempered tones: without a drone, intervals use equal temperament (project decision). */
export function intervalTones(trial: IntervalTrial, timbre: Timbre, a4Hz: number): ToneSpec[] {
  const low = midiToHz(trial.lowMidi, a4Hz)
  const high = midiToHz(trial.highMidi, a4Hz)
  if (trial.direction === 'harmonic') {
    return [
      { hz: low, duration: 1.5, timbre, offset: 0, gainDb: -3 },
      { hz: high, duration: 1.5, timbre, offset: 0, gainDb: -3 },
    ]
  }
  const [first, second] = trial.direction === 'up' ? [low, high] : [high, low]
  return [
    { hz: first, duration: 0.8, timbre, offset: 0 },
    { hz: second, duration: 0.8, timbre, offset: 1.0 },
  ]
}

/** Short spoken-style name for buttons: "3 trưởng", "5 đúng", "4 tăng". */
export function shortIntervalName(i: IntervalName): string {
  return INTERVALS[i].label.replace('Quãng ', '').replace('Đồng âm', '1')
}
