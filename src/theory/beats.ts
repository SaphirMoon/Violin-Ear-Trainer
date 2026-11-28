import { INTERVALS, type IntervalName } from './intervals'

export interface BeatInfo {
  /** Beats per second between the two coinciding partials. */
  rate: number
  /** Harmonic number on the lower tone that coincides (3 for a fifth). */
  lowerPartial: number
  /** Harmonic number on the upper tone that coincides (2 for a fifth). */
  upperPartial: number
}

/**
 * Beat rate heard between two harmonic tones tuned near `interval` (FR-IN-03).
 *
 * For a just ratio upper/lower = p/q, partial p of the lower tone meets partial q of
 * the upper tone, so the beat rate is |p·lower − q·upper|. It is 0 when the interval
 * is pure. Beats only appear if both timbres contain those partials: a pure sine
 * fifth (needs partial 3) does not beat.
 */
export function beatRate(lowerHz: number, upperHz: number, interval: IntervalName): BeatInfo {
  if (!(lowerHz > 0) || !(upperHz > 0) || !Number.isFinite(lowerHz + upperHz)) {
    throw new RangeError(`Frequencies must be positive and finite, got ${lowerHz}, ${upperHz}`)
  }
  const [p, q] = INTERVALS[interval].justRatio
  return { rate: Math.abs(p * lowerHz - q * upperHz), lowerPartial: p, upperPartial: q }
}
