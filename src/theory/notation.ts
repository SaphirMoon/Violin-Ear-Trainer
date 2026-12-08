import { signatureAccidentals, signatureAlteration, type Fifths } from './keySignature'
import { LETTERS, type SpelledNote } from './notes'
import type { Meter } from './scales'

/**
 * Pure layout for the hand-drawn treble-clef score of the "Chạy gam" section (FR-SC-03).
 * Units: one staff space (the distance between two staff lines) is SP units; the SVG view box
 * of each line is in these units and is scaled to the screen width.
 */
export const SP = 10

/** Staff position: 0 = bottom line (E4), 8 = top line (F5), one step per letter. */
export function staffStep(note: SpelledNote): number {
  return note.octave * 7 + LETTERS.indexOf(note.letter) - (4 * 7 + 2)
}

/** Ledger lines a note needs, as staff steps (G3 → [−2, −4], A5 → [10]). */
export function ledgerSteps(step: number): number[] {
  const out: number[] = []
  for (let s = -2; s >= step; s -= 2) out.push(s)
  for (let s = 10; s <= step; s += 2) out.push(s)
  return out
}

/** Notes below the middle line (B4) take an up stem, the middle line and above a down stem. */
export function stemUp(step: number): boolean {
  return step < 4
}

export type AccidentalMark = 'sharp' | 'flat' | 'natural' | 'doubleSharp' | 'doubleFlat'

const MARKS: Readonly<Record<string, AccidentalMark>> = {
  '-2': 'doubleFlat',
  '-1': 'flat',
  '0': 'natural',
  '1': 'sharp',
  '2': 'doubleSharp',
}

/**
 * Accidentals to write before each note (FR-SC-02). A sign is required when the note differs
 * from the key signature or from an earlier accidental on the same line-or-space in the same
 * bar (accidentals last to the end of the bar). A courtesy sign is added when the same note
 * name in the same octave was last played with another alteration, so the descending melodic
 * minor shows its naturals in both octaves.
 */
export function accidentalMarks(
  notes: readonly SpelledNote[],
  keySignature: Fifths,
  barOf: (index: number) => number,
): (AccidentalMark | null)[] {
  let bar = -1
  let memory = new Map<string, number>()
  const lastByPlace = new Map<string, number>()
  return notes.map((note, i) => {
    if (barOf(i) !== bar) {
      bar = barOf(i)
      memory = new Map()
    }
    const place = `${note.letter}${note.octave}`
    const current = memory.get(place) ?? signatureAlteration(keySignature, note.letter)
    const last = lastByPlace.get(place)
    const required = note.accidental !== current
    const courtesy = last !== undefined && last !== note.accidental
    lastByPlace.set(place, note.accidental)
    if (!required && !courtesy) return null
    memory.set(place, note.accidental)
    return MARKS[String(note.accidental)] ?? null
  })
}

export type NoteValue = 'eighth' | 'quarter' | 'dottedQuarter' | 'half' | 'dottedHalf' | 'whole'

const VALUE_BY_BEATS: readonly [number, NoteValue][] = [
  [0.5, 'eighth'],
  [1, 'quarter'],
  [1.5, 'dottedQuarter'],
  [2, 'half'],
  [3, 'dottedHalf'],
  [4, 'whole'],
]

/** Written value of a note lasting `beats` quarter-note beats; null if it needs a tie. */
export function noteValueOf(beats: number): NoteValue | null {
  return VALUE_BY_BEATS.find(([b]) => b === beats)?.[1] ?? null
}

/** Bar (0-based) of note `index` when notes fill bars evenly from the first beat. */
export function barOfIndex(index: number, meter: Meter, notesPerBeat: number): number {
  return Math.floor(index / (meter.beats * notesPerBeat))
}

/**
 * The last note is held to the end of its bar (a whole note at the end of a 4/4 scale) when that
 * can be written as one note; otherwise it keeps the length of the others.
 */
export function finalNoteBeats(count: number, meter: Meter, notesPerBeat: number): number {
  const perBar = meter.beats * notesPerBeat
  const position = (count - 1) % perBar
  const remaining = meter.beats - position / notesPerBeat
  return noteValueOf(remaining) ? remaining : 1 / notesPerBeat
}

// ---------- Layout ----------

export interface LayoutOptions {
  meter: Meter
  notesPerBeat: 1 | 2
  keySignature: Fifths
  /** Width available on screen, in CSS pixels. */
  widthPx: number
  /** Smallest acceptable scale (px per unit) before another line is used. Default 0.55. */
  minScale?: number
  /** Largest scale; wider screens spread the notes instead. Default 1.25. */
  maxScale?: number
}

export interface NoteGlyph {
  index: number
  x: number
  y: number
  step: number
  value: NoteValue
  accidental: AccidentalMark | null
  /** y of each ledger line. */
  ledgers: number[]
  stemUp: boolean
  /** Stem from the notehead to its end; null for whole notes. */
  stem: { x: number; y1: number; y2: number } | null
  /** Unbeamed eighth: draw a flag. */
  flag: boolean
}

export interface BeamGlyph {
  x1: number
  y1: number
  x2: number
  y2: number
  up: boolean
}

export interface KeySigGlyph {
  x: number
  y: number
  mark: 'sharp' | 'flat'
}

export interface ScoreLine {
  notes: NoteGlyph[]
  beams: BeamGlyph[]
  barlines: { x: number; final: boolean }[]
  keySignature: KeySigGlyph[]
  /** x of the time signature, on the first line only. */
  timeX: number | null
}

export interface ScoreLayout {
  /** View-box width of every line (lines share it so they scale alike). */
  width: number
  /** View-box height of one line. */
  lineHeight: number
  /** y of the top staff line inside a line. */
  staffTop: number
  lines: ScoreLine[]
}

const STAFF_TOP = 3.2 * SP
const LINE_HEIGHT = 11.2 * SP
const CLEF_X = 0.4 * SP
const CLEF_WIDTH = 3 * SP
const KEY_SIG_STEP = 1.1 * SP
const TIME_WIDTH = 2.2 * SP
const HEADER_GAP = 1.4 * SP
const NOTE_ADVANCE = 2.2 * SP
const ACCIDENTAL_ROOM = 1.3 * SP
const BAR_GAP = 0.8 * SP
/** Half the width of a notehead. */
export const HEAD_RX = 0.62 * SP

/** Staff steps of the sharps and flats of a treble-clef key signature, in order. */
const SHARP_STEPS = [8, 5, 9, 6, 3, 7, 4]
const FLAT_STEPS = [4, 7, 3, 6, 2, 5, 1]

export const stepY = (step: number) => STAFF_TOP + ((8 - step) * SP) / 2

/**
 * Stem of a notehead: 3.5 staff spaces long, on the right going up and on the left going down;
 * notes far outside the staff get a stem that reaches the middle line.
 */
function stemFor(headX: number, step: number, up: boolean): { x: number; y1: number; y2: number } {
  return {
    x: up ? headX + HEAD_RX - 0.6 : headX - HEAD_RX + 0.6,
    y1: stepY(step),
    y2: stepY(up ? Math.max(step + 7, 4) : Math.min(step - 7, 4)),
  }
}

function headerWidth(keySignature: Fifths, withTime: boolean): number {
  const marks = signatureAccidentals(keySignature).length
  return CLEF_X + CLEF_WIDTH + marks * KEY_SIG_STEP + (withTime ? TIME_WIDTH : 0) + HEADER_GAP
}

interface Slot {
  index: number
  /** Space the note takes before the next one (without justification). */
  advance: number
  /** Extra room on the left for an accidental. */
  lead: number
  barEnd: boolean
}

function lineNatural(slots: readonly Slot[], header: number): number {
  return header + slots.reduce((w, s) => w + s.lead + s.advance + (s.barEnd ? BAR_GAP : 0), 0)
}

/** Splits `count` bars into `lines` groups, earlier lines taking the extra bar. */
function splitBars(count: number, lines: number): number[][] {
  const out: number[][] = []
  let bar = 0
  for (let l = 0; l < lines; l++) {
    const size = Math.ceil((count - bar) / (lines - l))
    out.push(Array.from({ length: size }, (_, i) => bar + i))
    bar += size
  }
  return out
}

/** Lays out the run into lines that fit `widthPx` (FR-SC-03: phones get two lines, up / down). */
export function layoutScore(notes: readonly SpelledNote[], options: LayoutOptions): ScoreLayout {
  const { meter, notesPerBeat, keySignature, widthPx, minScale = 0.55, maxScale = 1.25 } = options
  const barOf = (i: number) => barOfIndex(i, meter, notesPerBeat)
  const marks = accidentalMarks(notes, keySignature, barOf)
  const finalBeats = finalNoteBeats(notes.length, meter, notesPerBeat)
  const baseBeats = 1 / notesPerBeat
  const barCount = notes.length ? barOf(notes.length - 1) + 1 : 0

  const slots: Slot[] = notes.map((_, i) => {
    const last = i === notes.length - 1
    return {
      index: i,
      advance: last ? NOTE_ADVANCE * Math.max(1, Math.min(2, finalBeats / 2)) : NOTE_ADVANCE,
      lead: marks[i] ? ACCIDENTAL_ROOM : 0,
      barEnd: last || barOf(i + 1) !== barOf(i),
    }
  })

  // Fewest lines that keep the notes readable.
  let groups = splitBars(barCount, 1)
  let natural = 0
  for (let lines = 1; lines <= Math.max(1, barCount); lines++) {
    groups = splitBars(barCount, lines)
    natural = Math.max(
      ...groups.map((bars, l) =>
        lineNatural(
          slots.filter((s) => bars.includes(barOf(s.index))),
          headerWidth(keySignature, l === 0),
        ),
      ),
    )
    if (widthPx / natural >= minScale) break
  }
  const width = Math.max(natural, widthPx / maxScale)

  const lines: ScoreLine[] = groups.map((bars, l) => {
    const lineSlots = slots.filter((s) => bars.includes(barOf(s.index)))
    const header = headerWidth(keySignature, l === 0)
    const extra = (width - lineNatural(lineSlots, header)) / Math.max(1, lineSlots.length)

    const keySig: KeySigGlyph[] = signatureAccidentals(keySignature).map((s, k) => ({
      x: CLEF_X + CLEF_WIDTH + k * KEY_SIG_STEP + 0.35 * SP,
      y: stepY((s.accidental > 0 ? SHARP_STEPS : FLAT_STEPS)[k]!),
      mark: s.accidental > 0 ? 'sharp' : 'flat',
    }))

    const glyphs: NoteGlyph[] = []
    const barlines: ScoreLine['barlines'] = []
    let x = header
    for (const slot of lineSlots) {
      const i = slot.index
      const note = notes[i]!
      const step = staffStep(note)
      const y = stepY(step)
      const beats = i === notes.length - 1 ? finalBeats : baseBeats
      const value = noteValueOf(beats) ?? 'quarter'
      const up = stemUp(step)
      const headX = x + slot.lead + HEAD_RX
      glyphs.push({
        index: i,
        x: headX,
        y,
        step,
        value,
        accidental: marks[i] ?? null,
        ledgers: ledgerSteps(step).map(stepY),
        stemUp: up,
        stem: value === 'whole' ? null : stemFor(headX, step, up),
        flag: value === 'eighth',
      })
      x += slot.lead + slot.advance + extra
      if (slot.barEnd) {
        x += BAR_GAP
        // Midway between this notehead and where the next bar starts.
        barlines.push({ x: (headX + HEAD_RX + x) / 2, final: i === notes.length - 1 })
      }
    }
    // The last barline of a line sits at the right edge.
    const lastBar = barlines[barlines.length - 1]
    if (lastBar) lastBar.x = width - (lastBar.final ? 2 : 0.6)

    return {
      notes: glyphs,
      beams: beamEighths(glyphs, notesPerBeat),
      barlines,
      keySignature: keySig,
      timeX: l === 0 ? CLEF_X + CLEF_WIDTH + keySig.length * KEY_SIG_STEP + 0.3 * SP : null,
    }
  })

  return { width, lineHeight: LINE_HEIGHT, staffTop: STAFF_TOP, lines }
}

/**
 * Beams the eighths of each beat in pairs (FR-SC-03). The beam follows the notes' direction but
 * slopes at most one staff space; stems are lengthened to meet it. A lone eighth gets a flag.
 */
function beamEighths(glyphs: NoteGlyph[], notesPerBeat: number): BeamGlyph[] {
  const beams: BeamGlyph[] = []
  if (notesPerBeat !== 2) return beams
  const eighths = glyphs.filter((g) => g.value === 'eighth')
  const byBeat = new Map<number, NoteGlyph[]>()
  for (const g of eighths) {
    const beat = Math.floor(g.index / 2)
    byBeat.set(beat, [...(byBeat.get(beat) ?? []), g])
  }
  for (const group of byBeat.values()) {
    if (group.length < 2) continue
    const first = group[0]!
    const last = group[group.length - 1]!
    // Direction from the note farthest from the middle line.
    const far = group.reduce((a, b) => (Math.abs(b.step - 4) > Math.abs(a.step - 4) ? b : a))
    const up = stemUp(far.step)
    for (const g of group) {
      g.stemUp = up
      g.flag = false
      g.stem = stemFor(g.x, g.step, up)
    }
    const x1 = first.stem!.x
    const x2 = last.stem!.x
    const rise = Math.max(-SP, Math.min(SP, last.stem!.y2 - first.stem!.y2))
    const slope = x2 === x1 ? 0 : rise / (x2 - x1)
    // Shift the beam so that no stem gets shorter than its natural length.
    const offsets = group.map((g) => g.stem!.y2 - slope * (g.stem!.x - x1))
    const base = up ? Math.min(...offsets) : Math.max(...offsets)
    for (const g of group) g.stem!.y2 = base + slope * (g.stem!.x - x1)
    beams.push({ x1, y1: base, x2, y2: base + slope * (x2 - x1), up })
  }
  return beams
}
