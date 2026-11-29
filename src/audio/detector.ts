import { PitchDetector } from 'pitchy'
import { estimateFrequency } from './analysis'

export interface PitchFrame {
  /** Detected fundamental, or null when the frame is too quiet, unclear or out of range. */
  hz: number | null
  /** McLeod clarity, 0–1. */
  clarity: number
  /** Frame level in dBFS. */
  rmsDb: number
}

export interface TrackerOptions {
  sampleRate: number
  frameSize?: number
  /** Lowest accepted pitch. Default 185 Hz (just under G3). */
  minHz?: number
  /** Highest accepted pitch. Default 2800 Hz (above E7). */
  maxHz?: number
  /** Minimum MPM clarity. Default 0.9. */
  clarityThreshold?: number
  /** Frames quieter than this are ignored. Default −55 dBFS. */
  minRmsDb?: number
  /**
   * Above this pitch the MPM estimate is refined by comparing the phase of the fundamental in
   * the two halves of the frame; MPM's parabolic interpolation loses precision when a period is
   * only a few dozen samples long. Default 900 Hz.
   */
  refineAboveHz?: number
}

/** Frames an octave jump must persist before it is believed (a common MPM error on violin). */
const OCTAVE_CONFIRM_FRAMES = 3
const OCTAVE_TOLERANCE_CENTS = 60

function centsBetween(a: number, b: number): number {
  return 1200 * Math.log2(a / b)
}

export function rmsDb(frame: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < frame.length; i++) sum += frame[i]! * frame[i]!
  const rms = Math.sqrt(sum / Math.max(1, frame.length))
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity
}

/**
 * Real-time pitch tracking (FR-PL-01): McLeod Pitch Method via `pitchy`, with a clarity gate,
 * a frequency window (G3–E7 by default, narrowed around a target when known) and octave-error
 * suppression that keeps the previous octave until a jump is confirmed.
 */
export class PitchTracker {
  readonly sampleRate: number
  readonly frameSize: number
  private readonly detector: PitchDetector<Float32Array>
  private minHz: number
  private maxHz: number
  private readonly clarityThreshold: number
  private readonly minRmsDb: number
  private readonly refineAboveHz: number
  private last: number | null = null
  private octaveRun = 0

  constructor({
    sampleRate,
    frameSize = 2048,
    minHz = 185,
    maxHz = 2800,
    clarityThreshold = 0.9,
    minRmsDb = -55,
    refineAboveHz = 900,
  }: TrackerOptions) {
    this.refineAboveHz = refineAboveHz
    this.sampleRate = sampleRate
    this.frameSize = frameSize
    this.detector = PitchDetector.forFloat32Array(frameSize)
    this.detector.minVolumeDecibels = minRmsDb
    this.minHz = minHz
    this.maxHz = maxHz
    this.clarityThreshold = clarityThreshold
    this.minRmsDb = minRmsDb
  }

  /** Restricts detection to [minHz, maxHz], e.g. ±150 cents around a target note. */
  setRange(minHz: number, maxHz: number): void {
    this.minHz = minHz
    this.maxHz = maxHz
    this.reset()
  }

  reset(): void {
    this.last = null
    this.octaveRun = 0
  }

  process(frame: Float32Array): PitchFrame {
    const level = rmsDb(frame)
    if (level < this.minRmsDb) {
      this.reset()
      return { hz: null, clarity: 0, rmsDb: level }
    }
    const [raw, clarity] = this.detector.findPitch(frame, this.sampleRate)
    if (!(raw > 0) || clarity < this.clarityThreshold) {
      return { hz: null, clarity, rmsDb: level }
    }

    let hz = raw
    if (this.last !== null) {
      const up = Math.abs(centsBetween(hz, this.last * 2)) < OCTAVE_TOLERANCE_CENTS
      const down = Math.abs(centsBetween(hz, this.last / 2)) < OCTAVE_TOLERANCE_CENTS
      if (up || down) {
        this.octaveRun++
        if (this.octaveRun < OCTAVE_CONFIRM_FRAMES) hz = up ? hz / 2 : hz * 2
        else this.octaveRun = 0
      } else {
        this.octaveRun = 0
      }
    }

    if (hz > this.refineAboveHz) {
      const half = this.frameSize / 2 / this.sampleRate
      const refined = estimateFrequency(frame, this.sampleRate, hz, {
        spanSeconds: half,
        frameSeconds: half,
      })
      // Keep the refinement only when it stays close to the MPM estimate.
      if (Math.abs(centsBetween(refined, hz)) < 30) hz = refined
    }

    if (hz < this.minHz || hz > this.maxHz) {
      return { hz: null, clarity, rmsDb: level }
    }
    this.last = hz
    return { hz, clarity, rmsDb: level }
  }
}

/** Runs a tracker over a whole signal with the given hop; returns one result per frame. */
export function trackSignal(
  samples: Float32Array,
  options: TrackerOptions,
  hop = 512,
): { time: number; frame: PitchFrame }[] {
  const tracker = new PitchTracker(options)
  const size = tracker.frameSize
  const out: { time: number; frame: PitchFrame }[] = []
  for (let start = 0; start + size <= samples.length; start += hop) {
    out.push({
      time: (start + size) / options.sampleRate,
      frame: tracker.process(samples.subarray(start, start + size)),
    })
  }
  return out
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}
