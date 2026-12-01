import { degreeToMidi, tonicMidi, DEGREES, type KeyId } from '../theory/keys'
import { midiToHz } from '../theory/pitch'
import type { TraceSample } from './heldNote'

/**
 * Scale exercise (FR-PL-05): play a major scale up and down; the app splits the pitch trace
 * into notes, matches them to the scale in order and scores each note.
 */
export type ScaleOctaves = 1 | 2

/** Usual violin starting notes: G3, D4 and A3. */
const START_OCTAVE: Readonly<Partial<Record<KeyId, number>>> = { G: 3, D: 4, A: 3 }

/** Ascending then descending MIDI notes (top note once). */
export function scaleNotes(key: KeyId, octaves: ScaleOctaves): number[] {
  const tonic = tonicMidi(key, START_OCTAVE[key] ?? 4)
  const up: number[] = []
  for (let o = 0; o < octaves; o++) {
    for (const d of DEGREES) up.push(degreeToMidi(d, tonic + 12 * o))
  }
  up.push(tonic + 12 * octaves)
  return [...up, ...up.slice(0, -1).reverse()]
}

export interface NoteSegment {
  start: number
  end: number
  medianHz: number
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

const cents = (a: number, b: number) => 1200 * Math.log2(a / b)

/**
 * Splits a trace into held notes: a new note starts when the pitch moves more than
 * `jumpCents` away from the current note's running median, or after a silence of `gap` s.
 * The first `attack` s of each note are ignored for its median. Notes shorter than
 * `minDuration` are dropped.
 */
export function segmentNotes(
  trace: readonly TraceSample[],
  { jumpCents = 60, gap = 0.15, attack = 0.08, minDuration = 0.18 } = {},
): NoteSegment[] {
  const segments: NoteSegment[] = []
  let current: TraceSample[] = []
  let lastT = -Infinity

  const close = () => {
    if (current.length === 0) return
    const start = current[0]!.t
    const end = current[current.length - 1]!.t
    if (end - start >= minDuration) {
      const steady = current.filter((s) => s.t - start >= attack).map((s) => s.hz!)
      segments.push({
        start,
        end,
        medianHz: median(steady.length ? steady : current.map((s) => s.hz!)),
      })
    }
    current = []
  }

  for (const s of trace) {
    if (s.hz === null) continue
    if (current.length && s.t - lastT >= gap) close()
    if (current.length) {
      const ref = median(current.slice(-6).map((x) => x.hz!))
      if (Math.abs(cents(s.hz, ref)) > jumpCents) close()
    }
    current.push(s)
    lastT = s.t
  }
  close()
  return segments
}

export interface ScaleNoteResult {
  midi: number
  /** Deviation from equal temperament, or null if the note was not found. */
  cents: number | null
}

/**
 * Matches segments to the expected notes in order. A segment is accepted for the next unmatched
 * note (looking up to `lookahead` notes ahead, so a skipped note does not derail the rest) when
 * it lies within `toleranceCents` of it. Segments that match nothing (slips, repeats) are ignored.
 */
export function alignToScale(
  segments: readonly NoteSegment[],
  expected: readonly number[],
  a4Hz: number,
  { toleranceCents = 70, lookahead = 2 } = {},
): ScaleNoteResult[] {
  const results: ScaleNoteResult[] = expected.map((midi) => ({ midi, cents: null }))
  let pointer = 0
  for (const seg of segments) {
    for (let i = pointer; i < Math.min(expected.length, pointer + 1 + lookahead); i++) {
      const dev = cents(seg.medianHz, midiToHz(expected[i]!, a4Hz))
      if (Math.abs(dev) <= toleranceCents) {
        results[i]!.cents = dev
        pointer = i + 1
        break
      }
    }
    if (pointer >= expected.length) break
  }
  return results
}

export interface ScaleScore {
  found: number
  total: number
  meanAbsCents: number | null
}

export function scoreScale(results: readonly ScaleNoteResult[]): ScaleScore {
  const found = results.filter((r) => r.cents !== null)
  return {
    found: found.length,
    total: results.length,
    meanAbsCents: found.length
      ? found.reduce((s, r) => s + Math.abs(r.cents!), 0) / found.length
      : null,
  }
}

// ---------- Strings and fingers (first position) ----------

export type ViolinString = 'G' | 'D' | 'A' | 'E'
export const STRINGS: readonly ViolinString[] = ['G', 'D', 'A', 'E']
const OPEN: Readonly<Record<ViolinString, number>> = { G: 55, D: 62, A: 69, E: 76 }

export type Finger = 0 | 1 | 2 | 3 | 4
export const FINGERS: readonly Finger[] = [0, 1, 2, 3, 4]

export interface Fingering {
  string: ViolinString
  finger: Finger
}

/**
 * First-position fingering as used in scales: open strings where possible, 1st finger a
 * semitone or tone up, 2nd a minor/major third, 3rd a fourth, 4th a fifth (only on E, B5).
 * Notes outside first position return null.
 */
export function firstPositionFingering(midi: number): Fingering | null {
  for (let i = STRINGS.length - 1; i >= 0; i--) {
    const string = STRINGS[i]!
    const offset = midi - OPEN[string]
    if (offset < 0) continue
    if (offset === 0) return { string, finger: 0 }
    if (offset <= 2) return { string, finger: 1 }
    if (offset <= 4) return { string, finger: 2 }
    if (offset <= 6) return { string, finger: 3 }
    if (offset === 7 && string === 'E') return { string, finger: 4 }
    return null
  }
  return null
}

export interface HeatCell {
  string: ViolinString
  finger: Finger
  /** Mean signed deviation (− flat, + sharp). */
  meanCents: number
  count: number
}

/** Aggregates note results across takes into string × finger cells (FR-PL-05 heatmap). */
export function fingerHeatmap(results: readonly ScaleNoteResult[]): HeatCell[] {
  const cells = new Map<
    string,
    { string: ViolinString; finger: Finger; sum: number; count: number }
  >()
  for (const r of results) {
    if (r.cents === null) continue
    const f = firstPositionFingering(r.midi)
    if (!f) continue
    const key = `${f.string}${f.finger}`
    const cell = cells.get(key) ?? { ...f, sum: 0, count: 0 }
    cell.sum += r.cents
    cell.count++
    cells.set(key, cell)
  }
  return [...cells.values()].map((c) => ({
    string: c.string,
    finger: c.finger,
    meanCents: c.sum / c.count,
    count: c.count,
  }))
}
