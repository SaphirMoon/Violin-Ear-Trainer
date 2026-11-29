/**
 * Offline signal measurements used to verify the synth (FR-AU-01 acceptance) and by tests.
 * Pure functions over sample arrays; no Web Audio dependency.
 */

/** Complex DFT coefficient of `samples[from, from+length)` at `hz`, Hann-windowed. */
function dftAt(
  samples: ArrayLike<number>,
  sampleRate: number,
  hz: number,
  from: number,
  length: number,
): { re: number; im: number } {
  let re = 0
  let im = 0
  const w = (2 * Math.PI * hz) / sampleRate
  for (let n = 0; n < length; n++) {
    const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (length - 1))
    const x = samples[from + n]! * window
    // Absolute sample index keeps the phase reference shared between frames.
    const k = from + n
    re += x * Math.cos(w * k)
    im -= x * Math.sin(w * k)
  }
  return { re, im }
}

/**
 * Precise frequency of the component near `nominalHz`: compares the phase of that component
 * in two frames `spanSeconds` apart. Resolves deviations up to ±1 / (2·span) Hz.
 */
export function estimateFrequency(
  samples: ArrayLike<number>,
  sampleRate: number,
  nominalHz: number,
  { from = 0, spanSeconds = 0.25, frameSeconds = 0.1 } = {},
): number {
  const frame = Math.round(frameSeconds * sampleRate)
  const span = Math.round(spanSeconds * sampleRate)
  if (from + span + frame > samples.length) throw new RangeError('Signal too short')
  const a = dftAt(samples, sampleRate, nominalHz, from, frame)
  const b = dftAt(samples, sampleRate, nominalHz, from + span, frame)
  // Phases are measured against a reference rotating at nominalHz, so the residual
  // phase drift between frames is 2π·Δf·span.
  let dPhase = Math.atan2(b.im, b.re) - Math.atan2(a.im, a.re)
  dPhase = ((((dPhase + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return nominalHz + dPhase / (2 * Math.PI * (span / sampleRate))
}

export function rms(samples: ArrayLike<number>, from = 0, to = samples.length): number {
  let sum = 0
  for (let i = from; i < to; i++) sum += samples[i]! ** 2
  return Math.sqrt(sum / Math.max(1, to - from))
}

/**
 * Click detector: the largest sample-to-sample jump inside [from, to), relative to the largest
 * jump in the steady-state reference window. A hard onset gives a ratio well above 1.
 */
export function maxStepRatio(
  samples: ArrayLike<number>,
  window: [number, number],
  reference: [number, number],
): number {
  const maxStep = (from: number, to: number) => {
    let m = 0
    for (let i = Math.max(1, from); i < to; i++) {
      m = Math.max(m, Math.abs(samples[i]! - samples[i - 1]!))
    }
    return m
  }
  const ref = maxStep(...reference)
  return ref === 0 ? Infinity : maxStep(...window) / ref
}
