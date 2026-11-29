/** Timing of a tone's gain envelope, in seconds (FR-AU-01: no clicks at onset or offset). */
export interface EnvelopeShape {
  attack: number
  release: number
}

export const DEFAULT_ENVELOPE: Readonly<EnvelopeShape> = { attack: 0.015, release: 0.04 }

export interface EnvelopePoint {
  time: number
  value: number
}

/**
 * Linear attack–sustain–release breakpoints for a tone that starts at `start` and lasts
 * `duration` seconds in total (release included). Attack and release shrink proportionally
 * when the tone is too short to fit both.
 */
export function envelopePoints(
  start: number,
  duration: number,
  peak: number,
  { attack, release }: EnvelopeShape = DEFAULT_ENVELOPE,
): EnvelopePoint[] {
  if (!(duration > 0)) throw new RangeError(`duration must be positive, got ${duration}`)
  const scale = Math.min(1, duration / (attack + release))
  const a = attack * scale
  const r = release * scale
  const end = start + duration
  return [
    { time: start, value: 0 },
    { time: start + a, value: peak },
    { time: end - r, value: peak },
    { time: end, value: 0 },
  ]
}

export function dbToGain(db: number): number {
  return 10 ** (db / 20)
}
