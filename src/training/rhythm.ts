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
  const { notesPerBeat, meter, countInBars = 1 } = options
  const bpm = clampTempo(options.bpm, notesPerBeat)
  const beatSeconds = 60 / bpm
  const step = beatSeconds / notesPerBeat
  const finalBeats = options.finalBeats ?? 1 / notesPerBeat
  const musicStart = countInBars * meter.beats * beatSeconds

  const notes: TimedNote[] = Array.from({ length: count }, (_, i) => ({
    start: musicStart + i * step,
    duration: i === count - 1 ? finalBeats * beatSeconds : step,
  }))
  const last = notes[notes.length - 1]
  const total = last ? last.start + last.duration : musicStart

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
  if (notes.length === 0 || t < notes[0]!.start) return -1
  const step = notes.length > 1 ? notes[1]!.start - notes[0]!.start : notes[0]!.duration
  const i = Math.min(notes.length - 1, Math.floor((t - notes[0]!.start) / step + 1e-9))
  const n = notes[i]!
  return t < n.start + n.duration ? i : -1
}
