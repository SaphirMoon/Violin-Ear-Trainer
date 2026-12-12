/**
 * Timing of a run played to a metronome (FR-SC-04, FR-SC-05, FR-SC-07): one count-in bar of
 * clicks, then the notes on an even grid, the last note held to the end of its bar.
 * Times are seconds from the first count-in click.
 */
export const MIN_BPM = 30
export const MAX_BPM = 160
export const DEFAULT_BPM = 60
export const BPM_STEP = 2
/** Shortest note the grid may produce (FR-SC-07). */
export const MIN_NOTE_SECONDS = 0.25

export interface TimelineOptions {
  bpm: number
  notesPerBeat: 1 | 2
  meter: { beats: number }
  /** Bars of clicks before the first note. Default 1. */
  countInBars?: number
  /** Length of the last note in beats (see finalNoteBeats). Default: one grid step. */
  finalBeats?: number
}

export interface Click {
  time: number
  /** First beat of a bar. */
  accent: boolean
  /** Part of the count-in. */
  countIn: boolean
}

export interface TimedNote {
  start: number
  duration: number
}

export interface Timeline {
  beatSeconds: number
  /** When the first note starts. */
  musicStart: number
  /** Every beat from the count-in to the end of the last note. */
  clicks: Click[]
  notes: TimedNote[]
  /** End of the last note. */
  total: number
}

/** Highest tempo that keeps notes at least MIN_NOTE_SECONDS long. */
export function maxBpm(notesPerBeat: number): number {
  return Math.min(MAX_BPM, Math.floor(60 / (MIN_NOTE_SECONDS * notesPerBeat)))
}

/** Tempo within 30–160 BPM and the 0.25 s note floor, rounded to a whole BPM. */
export function clampTempo(bpm: number, notesPerBeat: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM
  return Math.min(maxBpm(notesPerBeat), Math.max(MIN_BPM, Math.round(bpm)))
}

export function buildTimeline(count: number, options: TimelineOptions): Timeline {
  const finalBeats = options.finalBeats ?? 1 / options.notesPerBeat
  return buildEventTimeline(
    Array.from({ length: count }, (_, i) => ({
      beats: i === count - 1 ? finalBeats : 1 / options.notesPerBeat,
    })),
    options,
  )
}

/**
 * Timing of written notes and rests of any length (a piece, FR-SC-12). `notesPerBeat` is the
 * densest grid used (2 when the piece has eighths) and only bounds the tempo. Rests make no
 * timeline note; the clicks run to the end of the last event.
 */
export function buildEventTimeline(
  events: readonly { beats: number; rest?: boolean }[],
  options: Omit<TimelineOptions, 'finalBeats'>,
): Timeline {
  const { notesPerBeat, meter, countInBars = 1 } = options
  const bpm = clampTempo(options.bpm, notesPerBeat)
  const beatSeconds = 60 / bpm
  const musicStart = countInBars * meter.beats * beatSeconds

  const notes: TimedNote[] = []
  let beat = 0
  for (const e of events) {
    if (!e.rest) {
      notes.push({ start: musicStart + beat * beatSeconds, duration: e.beats * beatSeconds })
    }
    beat += e.beats
  }
  const total = musicStart + beat * beatSeconds

  const clicks: Click[] = []
  const beats = Math.round(total / beatSeconds)
  for (let b = 0; b < beats; b++) {
    clicks.push({
      time: b * beatSeconds,
      accent: b % meter.beats === 0,
      countIn: b < countInBars * meter.beats,
    })
  }
  return { beatSeconds, musicStart, clicks, notes, total }
}

/** Index of the note sounding at time `t` (seconds on the timeline), or −1. */
export function noteIndexAt(timeline: Timeline, t: number): number {
  const { notes } = timeline
  // Last note starting at or before t.
  let lo = 0
  let hi = notes.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (notes[mid]!.start <= t + 1e-9) {
      found = mid
      lo = mid + 1
    } else {
      hi = mid - 1
    }
  }
  if (found < 0) return -1
  const n = notes[found]!
  return t < n.start + n.duration ? found : -1
}
