import { INTERVALS, type IntervalName } from './intervals'

export interface JustReading {
  /** Simple interval above the drone (octaves folded away). */
  interval: IntervalName
  /** Whole octaves between the drone and the interval's lower note (can be negative). */
  octaves: number
  /** Deviation from the pure interval, in cents. */
  cents: number
}

const SIMPLE: readonly IntervalName[] = (Object.keys(INTERVALS) as IntervalName[]).filter(
  (i) => i !== 'P8',
)

/**
 * FR-AU-04 (just intonation): the nearest pure interval over the drone and how far `hz` is from
 * it. Used by the tuner when practising scales against a drone.
 */
export function nearestJust(hz: number, droneHz: number): JustReading {
  if (!(hz > 0) || !(droneHz > 0)) throw new RangeError('Frequencies must be positive')
  const octaves = Math.floor(Math.log2(hz / droneHz))
  let best: JustReading | null = null
  // Check this octave and the neighbours so notes just below a boundary find their match.
  for (const k of [octaves - 1, octaves, octaves + 1]) {
    for (const interval of SIMPLE) {
      const [num, den] = INTERVALS[interval].justRatio
      const target = droneHz * 2 ** k * (num / den)
      const cents = 1200 * Math.log2(hz / target)
      if (!best || Math.abs(cents) < Math.abs(best.cents)) best = { interval, octaves: k, cents }
    }
  }
  return best!
}
