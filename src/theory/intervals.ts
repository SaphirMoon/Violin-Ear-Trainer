export type IntervalName =
  'P1' | 'm2' | 'M2' | 'm3' | 'M3' | 'P4' | 'TT' | 'P5' | 'm6' | 'M6' | 'm7' | 'M7' | 'P8'

/**
 * `equal`: 12-tone equal temperament (default everywhere).
 * `just`: small-integer ratios. Drone exercises use it so that "in tune" means beatless.
 */
export type Temperament = 'equal' | 'just'

export interface IntervalInfo {
  semitones: number
  /** Just ratio as [numerator, denominator] of upper/lower frequency. */
  justRatio: readonly [number, number]
  /** UI label. */
  label: string
}

export const INTERVALS: Readonly<Record<IntervalName, IntervalInfo>> = {
  P1: { semitones: 0, justRatio: [1, 1], label: 'Đồng âm' },
  m2: { semitones: 1, justRatio: [16, 15], label: 'Quãng 2 thứ' },
  M2: { semitones: 2, justRatio: [9, 8], label: 'Quãng 2 trưởng' },
  m3: { semitones: 3, justRatio: [6, 5], label: 'Quãng 3 thứ' },
  M3: { semitones: 4, justRatio: [5, 4], label: 'Quãng 3 trưởng' },
  P4: { semitones: 5, justRatio: [4, 3], label: 'Quãng 4 đúng' },
  TT: { semitones: 6, justRatio: [45, 32], label: 'Quãng 4 tăng' },
  P5: { semitones: 7, justRatio: [3, 2], label: 'Quãng 5 đúng' },
  m6: { semitones: 8, justRatio: [8, 5], label: 'Quãng 6 thứ' },
  M6: { semitones: 9, justRatio: [5, 3], label: 'Quãng 6 trưởng' },
  m7: { semitones: 10, justRatio: [16, 9], label: 'Quãng 7 thứ' },
  M7: { semitones: 11, justRatio: [15, 8], label: 'Quãng 7 trưởng' },
  P8: { semitones: 12, justRatio: [2, 1], label: 'Quãng 8 đúng' },
}

/** Intervals used against the drone in the MVP (FR-IN-01). */
export const DRONE_INTERVALS_MVP = ['P1', 'P8', 'P5'] as const satisfies readonly IntervalName[]

/** Intervals added in v1 (FR-IN-04), judged by just ratios over the drone like the rest. */
export const DRONE_INTERVALS_EXTENDED = [
  'P4',
  'M3',
  'm3',
  'M6',
] as const satisfies readonly IntervalName[]

export const DRONE_INTERVALS: readonly IntervalName[] = [
  ...DRONE_INTERVALS_MVP,
  ...DRONE_INTERVALS_EXTENDED,
]

/** Frequency ratio upper/lower of an interval. */
export function intervalRatio(name: IntervalName, temperament: Temperament): number {
  const info = INTERVALS[name]
  if (temperament === 'just') {
    const [num, den] = info.justRatio
    return num / den
  }
  return 2 ** (info.semitones / 12)
}

/** Size of an interval in cents. */
export function intervalCents(name: IntervalName, temperament: Temperament): number {
  return 1200 * Math.log2(intervalRatio(name, temperament))
}
