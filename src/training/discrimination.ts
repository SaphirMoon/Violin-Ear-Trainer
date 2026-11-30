import { hzFromCents, midiToHz } from '../theory/pitch'
import type { MidiRange } from '../theory/ranges'
import { chance, uniform, type Rng } from './rng'

export type PitchDirection = 'higher' | 'lower'

/** One "is the second tone higher or lower?" trial (FR-AS-01, FR-DI-01). */
export interface PairTrial {
  referenceHz: number
  targetHz: number
  /** Signed deviation of the second tone from the first, in cents. */
  deviationCents: number
  answer: PitchDirection
  /** Per-tone level change in dB so loudness never hints at the answer (FR-AU-05). */
  gainsDb: [number, number]
}

/** FR-AU-05: each tone is randomly up to ±2 dB louder or softer. */
export const LOUDNESS_JITTER_DB = 2

export function loudnessJitter(rng: Rng): number {
  return uniform(rng, -LOUDNESS_JITTER_DB, LOUDNESS_JITTER_DB)
}

/**
 * Draws a reference pitch uniformly (in cents) across `range` and places the second tone
 * `levelCents` above or below it with equal probability. A random reference stops the
 * listener from memorising one pitch.
 */
export function makePairTrial(
  range: MidiRange,
  levelCents: number,
  a4Hz: number,
  rng: Rng,
): PairTrial {
  const lowHz = midiToHz(range.low, a4Hz)
  const spanCents = (range.high - range.low) * 100
  const referenceHz = hzFromCents(lowHz, uniform(rng, 0, spanCents))
  const answer: PitchDirection = chance(rng, 0.5) ? 'higher' : 'lower'
  const deviationCents = answer === 'higher' ? levelCents : -levelCents
  return {
    referenceHz,
    targetHz: hzFromCents(referenceHz, deviationCents),
    deviationCents,
    answer,
    gainsDb: [loudnessJitter(rng), loudnessJitter(rng)],
  }
}

/** Reaction time after removing the configured output latency, never negative. */
export function correctedReactionMs(rawMs: number, outputLatencyMs: number): number {
  return Math.max(0, Math.round(rawMs - outputLatencyMs))
}
