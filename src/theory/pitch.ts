/** Default concert pitch (FR-AU-04). */
export const DEFAULT_A4_HZ = 440
/** Allowed concert pitch range in settings (FR-AU-04). */
export const A4_MIN_HZ = 415
export const A4_MAX_HZ = 446

const A4_MIDI = 69

function assertFrequency(hz: number, name: string): void {
  if (!Number.isFinite(hz) || hz <= 0) {
    throw new RangeError(`${name} must be a positive finite frequency, got ${hz}`)
  }
}

/**
 * Distance in cents from `refHz` to `hz`: positive when `hz` is sharp of the reference.
 * cents = 1200 * log2(f / f_ref)
 */
export function cents(hz: number, refHz: number): number {
  assertFrequency(hz, 'hz')
  assertFrequency(refHz, 'refHz')
  return 1200 * Math.log2(hz / refHz)
}

/** Frequency `cents` away from `refHz`. f = f_ref * 2^(cents / 1200) */
export function hzFromCents(refHz: number, cents: number): number {
  assertFrequency(refHz, 'refHz')
  if (!Number.isFinite(cents)) throw new RangeError(`cents must be finite, got ${cents}`)
  return refHz * 2 ** (cents / 1200)
}

/** Equal-tempered frequency of a (possibly fractional) MIDI note number. */
export function midiToHz(midi: number, a4Hz: number = DEFAULT_A4_HZ): number {
  assertFrequency(a4Hz, 'a4Hz')
  return a4Hz * 2 ** ((midi - A4_MIDI) / 12)
}

/** Fractional MIDI note number of a frequency (69.5 = a quarter tone above A4). */
export function hzToMidi(hz: number, a4Hz: number = DEFAULT_A4_HZ): number {
  assertFrequency(hz, 'hz')
  assertFrequency(a4Hz, 'a4Hz')
  return A4_MIDI + 12 * Math.log2(hz / a4Hz)
}
