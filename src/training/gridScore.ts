import { cents } from '../theory/pitch'
import type { TimedNote } from './rhythm'

/**
 * Scoring of "Kéo cùng" (FR-SC-05, FR-SC-08): the player follows the model and the metronome,
 * so each note is measured inside its own slot of the beat grid instead of being found by
 * segmentation.
 */
export interface TimedPitch {
  /** Seconds on the same clock as the note times (the AudioContext clock). */
  t: number
  hz: number | null
}

export interface GridOptions {
  /**
   * Seconds from scheduling a note to hearing the player's answer in the microphone frames:
   * output latency (what the player hears is late) plus input latency.
   */
  latency: number
  /** Part of the note slot that is measured, skipping the bow change. Default 0.3–0.9. */
  from?: number
  to?: number
  /** Below this share of pitched frames the note counts as missed. Default 0.4. */
  minVoiced?: number
}

/** Extra delay of the microphone path (capture and frame buffering), in ms. */
export const INPUT_LATENCY_MS = 20

/** Latency to compensate: the calibrated headphone delay if set, else the browser's report. */
export function gridLatencySeconds(settingsMs: number, reportedMs: number): number {
  return ((settingsMs > 0 ? settingsMs : Math.max(0, reportedMs)) + INPUT_LATENCY_MS) / 1000
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/**
 * Median pitch of every note over [start + L + from·d, start + L + to·d]; null (missed) when too
 * few frames in that window have a pitch. `notes` carry absolute start times on the sample clock.
 */
export function gridMeasure(
  samples: readonly TimedPitch[],
  notes: readonly TimedNote[],
  { latency, from = 0.3, to = 0.9, minVoiced = 0.4 }: GridOptions,
): (number | null)[] {
  return notes.map((n) => {
    const a = n.start + latency + from * n.duration
    const b = n.start + latency + to * n.duration
    const inWindow = samples.filter((s) => s.t >= a && s.t <= b)
    if (inWindow.length === 0) return null
    const voiced = inWindow.filter((s) => s.hz !== null).map((s) => s.hz!)
    if (voiced.length / inWindow.length < minVoiced) return null
    return median(voiced)
  })
}

/**
 * Quietest leaked test tone (frame level, dBFS) that counts as a leak. The pitch detector hears
 * down to −55 dBFS, so a faint bleed from wired headphones is detected too; but a bowed violin
 * near the mic is some 20–30 dB louder and drowns it out, so only a louder leak can be scored
 * in place of the player.
 */
export const LEAK_MIN_DB = -40

/**
 * Leak check before the first "Kéo cùng" (FR-SC-05): a test tone outside the run is played; if
 * the microphone hears it, loud enough to matter, in at least `minShare` of the frames, the
 * speakers reach the mic. Frames without a level (`db`) count by pitch alone.
 */
export function heardTestTone(
  samples: readonly (TimedPitch & { db?: number })[],
  toneHz: number,
  { toleranceCents = 35, minShare = 0.3, minDb = LEAK_MIN_DB } = {},
): boolean {
  if (samples.length === 0) return false
  const hits = samples.filter(
    (s) =>
      s.hz !== null &&
      Math.abs(cents(s.hz, toneHz)) <= toleranceCents &&
      (s.db === undefined || s.db >= minDb),
  ).length
  return hits / samples.length >= minShare
}
