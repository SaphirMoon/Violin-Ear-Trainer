/**
 * Held-note analysis for Play & Judge (FR-PL-02): find the note in a pitch trace, skip the
 * bow attack, and take the median of the steady part. The median of a vibrato is its centre,
 * so finger vibrato is not mistaken for being out of tune.
 */
export interface TraceSample {
  /** Seconds, monotonically increasing. */
  t: number
  /** Detected pitch or null (silence, unclear, out of the target window). */
  hz: number | null
}

export interface HeldNoteOptions {
  /** Attack to discard after the onset. Default 0.15 s (FR-PL-02). */
  attackSeconds?: number
  /** Pitched frames in a row that mark an onset. Default 3. */
  onsetFrames?: number
  /** A gap without pitch at least this long ends the note. Default 0.15 s. */
  releaseGapSeconds?: number
  /** Minimum steady frames for a usable measurement. Default 8 (~170 ms at 47 fps). */
  minSteadyFrames?: number
}

export interface HeldNote {
  onset: number
  end: number
  /** Median deviation of the steady part from the reference, in cents. */
  medianCents: number
  /** [seconds since onset, cents] for every pitched frame of the note. */
  trace: [number, number][]
  steadyFrames: number
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/**
 * Analyses the longest held note in `samples` against `referenceHz`. Returns null when no
 * note is long enough to measure.
 */
export function analyseHeldNote(
  samples: readonly TraceSample[],
  referenceHz: number,
  {
    attackSeconds = 0.15,
    onsetFrames = 3,
    releaseGapSeconds = 0.15,
    minSteadyFrames = 8,
  }: HeldNoteOptions = {},
): HeldNote | null {
  // Split the trace into notes: runs of pitched frames, bridging gaps shorter than the release.
  const notes: TraceSample[][] = []
  let current: TraceSample[] = []
  let lastPitched = -Infinity
  for (const s of samples) {
    if (s.hz === null) continue
    if (current.length && s.t - lastPitched >= releaseGapSeconds) {
      notes.push(current)
      current = []
    }
    current.push(s)
    lastPitched = s.t
  }
  if (current.length) notes.push(current)

  let best: HeldNote | null = null
  for (const note of notes) {
    if (note.length < onsetFrames) continue
    const onset = note[0]!.t
    const end = note[note.length - 1]!.t
    const cents = note.map(
      (s) => [s.t - onset, 1200 * Math.log2(s.hz! / referenceHz)] as [number, number],
    )
    const steady = cents.filter(([dt]) => dt >= attackSeconds).map(([, c]) => c)
    if (steady.length < minSteadyFrames) continue
    if (!best || end - onset > best.end - best.onset) {
      best = { onset, end, medianCents: median(steady), trace: cents, steadyFrames: steady.length }
    }
  }
  return best
}
