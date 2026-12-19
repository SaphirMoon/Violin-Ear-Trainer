import { keyFifths, type Fifths, type Mode } from './keySignature'
import {
  LETTERS,
  LETTER_SEMITONES,
  noteToMidi,
  pitchClass,
  spellingPitchClass,
  type SpelledNote,
} from './notes'

/**
 * Scale and arpeggio runs for the "Chạy gam" section (FR-SC-01, FR-SC-02): two octaves up and
 * down in first position, top note once. The catalogue is data: a new key only needs a new
 * entry in TONICS and SCALE_CATALOGUE.
 */
export type TonicId = 'G' | 'A' | 'B' | 'C' | 'D'

export type ScalePatternId =
  | 'major'
  | 'naturalMinor'
  | 'harmonicMinor'
  | 'melodicMinor'
  | 'majorArpeggio'
  | 'minorArpeggio'
  | 'dim7Arpeggio'

export type PatternKind = 'scale' | 'arpeggio'
/** UI grouping of the pattern list: Trưởng / Thứ / Rải hợp âm. */
export type PatternGroup = 'major' | 'minor' | 'arpeggio'

export interface Meter {
  /** Beats per bar (quarter-note beats). */
  beats: 2 | 3 | 4
}

/** One note of a pattern: `letters` steps above the tonic's letter, `semitones` above its pitch. */
interface Step {
  letters: number
  semitones: number
}

export interface ScalePatternDef {
  id: ScalePatternId
  /** Vietnamese UI label in the pattern list. */
  label: string
  /** Full name with the tonic in place of {T}, e.g. '{T} thứ hoà âm'. */
  title: string
  group: PatternGroup
  kind: PatternKind
  /** The key the pattern belongs to; decides the default key signature. */
  mode: Mode
  meter: Meter
  /** One ascending octave from the tonic (the top tonic is added by buildRun). */
  up: readonly Step[]
  /** Descending form when it differs (melodic minor), written ascending like `up`. */
  down?: readonly Step[]
}

const steps = (letters: readonly number[], semitones: readonly number[]): Step[] =>
  letters.map((l, i) => ({ letters: l, semitones: semitones[i]! }))

const SEVEN = [0, 1, 2, 3, 4, 5, 6]
const NATURAL_MINOR = steps(SEVEN, [0, 2, 3, 5, 7, 8, 10])

export const SCALE_PATTERNS: Readonly<Record<ScalePatternId, ScalePatternDef>> = {
  major: {
    id: 'major',
    title: '{T} trưởng',
    label: 'Gam trưởng',
    group: 'major',
    kind: 'scale',
    mode: 'major',
    meter: { beats: 4 },
    up: steps(SEVEN, [0, 2, 4, 5, 7, 9, 11]),
  },
  naturalMinor: {
    id: 'naturalMinor',
    title: '{T} thứ tự nhiên',
    label: 'Thứ tự nhiên',
    group: 'minor',
    kind: 'scale',
    mode: 'minor',
    meter: { beats: 4 },
    up: NATURAL_MINOR,
  },
  harmonicMinor: {
    id: 'harmonicMinor',
    title: '{T} thứ hoà âm',
    label: 'Thứ hoà âm',
    group: 'minor',
    kind: 'scale',
    mode: 'minor',
    meter: { beats: 4 },
    up: steps(SEVEN, [0, 2, 3, 5, 7, 8, 11]),
  },
  melodicMinor: {
    id: 'melodicMinor',
    title: '{T} thứ giai điệu',
    label: 'Thứ giai điệu',
    group: 'minor',
    kind: 'scale',
    mode: 'minor',
    meter: { beats: 4 },
    up: steps(SEVEN, [0, 2, 3, 5, 7, 9, 11]),
    down: NATURAL_MINOR,
  },
  majorArpeggio: {
    id: 'majorArpeggio',
    title: 'Rải hợp âm {T} trưởng',
    label: 'Hợp âm chủ trưởng',
    group: 'arpeggio',
    kind: 'arpeggio',
    mode: 'major',
    meter: { beats: 3 },
    up: steps([0, 2, 4], [0, 4, 7]),
  },
  minorArpeggio: {
    id: 'minorArpeggio',
    title: 'Rải hợp âm {T} thứ',
    label: 'Hợp âm chủ thứ',
    group: 'arpeggio',
    kind: 'arpeggio',
    mode: 'minor',
    meter: { beats: 3 },
    up: steps([0, 2, 4], [0, 3, 7]),
  },
  dim7Arpeggio: {
    id: 'dim7Arpeggio',
    title: 'Rải hợp âm 7 giảm từ {T}',
    label: 'Hợp âm 7 giảm',
    group: 'arpeggio',
    kind: 'arpeggio',
    mode: 'minor',
    meter: { beats: 4 },
    // Strictly G–B♭–D♭–F♭; violin method books write it G–B♭–C♯–E (A–C–D♯–F♯), as here.
    up: steps([0, 2, 3, 5], [0, 3, 6, 9]),
  },
}

export interface TonicDef {
  id: TonicId
  /** Lowest note of every run in this key. */
  start: SpelledNote
  /** The top octave goes past first position (C6, D6): it is played in 3rd position. */
  shifts?: boolean
}

export const TONICS: Readonly<Record<TonicId, TonicDef>> = {
  G: { id: 'G', start: { letter: 'G', accidental: 0, octave: 3 } },
  A: { id: 'A', start: { letter: 'A', accidental: 0, octave: 3 } },
  B: { id: 'B', start: { letter: 'B', accidental: 0, octave: 3 } },
  C: { id: 'C', start: { letter: 'C', accidental: 0, octave: 4 }, shifts: true },
  D: { id: 'D', start: { letter: 'D', accidental: 0, octave: 4 }, shifts: true },
}

export const TONIC_ORDER: readonly TonicId[] = ['G', 'A', 'B', 'C', 'D']

export interface CatalogueEntry {
  pattern: ScalePatternId
  /**
   * Key signature written for this run, in fifths. Defaults to the pattern's own key (minor
   * patterns, the minor arpeggio and the diminished seventh use the minor key's signature);
   * change the number here to write a run with another signature.
   */
  keySignature: Fifths
  /**
   * Letter steps of one ascending octave, replacing the pattern's spelling (same pitches).
   * The diminished seventh from B is written B–D–F–G♯ rather than B–D–E♯–G♯.
   */
  letters?: readonly number[]
}

/** Every run, per tonic, in display order (FR-SC-01). */
export const SCALE_CATALOGUE: Readonly<Record<TonicId, readonly CatalogueEntry[]>> = {
  G: [
    { pattern: 'major', keySignature: 1 },
    { pattern: 'naturalMinor', keySignature: -2 },
    { pattern: 'harmonicMinor', keySignature: -2 },
    { pattern: 'melodicMinor', keySignature: -2 },
    { pattern: 'majorArpeggio', keySignature: 1 },
    { pattern: 'minorArpeggio', keySignature: -2 },
    { pattern: 'dim7Arpeggio', keySignature: -2 },
  ],
  A: [
    { pattern: 'major', keySignature: 3 },
    { pattern: 'naturalMinor', keySignature: 0 },
    { pattern: 'harmonicMinor', keySignature: 0 },
    { pattern: 'melodicMinor', keySignature: 0 },
    { pattern: 'majorArpeggio', keySignature: 3 },
    { pattern: 'minorArpeggio', keySignature: 0 },
    { pattern: 'dim7Arpeggio', keySignature: 0 },
  ],
  B: [
    { pattern: 'major', keySignature: 5 },
    { pattern: 'naturalMinor', keySignature: 2 },
    { pattern: 'harmonicMinor', keySignature: 2 },
    { pattern: 'melodicMinor', keySignature: 2 },
    { pattern: 'majorArpeggio', keySignature: 5 },
    { pattern: 'minorArpeggio', keySignature: 2 },
    { pattern: 'dim7Arpeggio', keySignature: 2, letters: [0, 2, 4, 5] },
  ],
  C: [
    { pattern: 'major', keySignature: 0 },
    { pattern: 'naturalMinor', keySignature: -3 },
    { pattern: 'harmonicMinor', keySignature: -3 },
    { pattern: 'melodicMinor', keySignature: -3 },
    { pattern: 'majorArpeggio', keySignature: 0 },
    { pattern: 'minorArpeggio', keySignature: -3 },
    { pattern: 'dim7Arpeggio', keySignature: -3 },
  ],
  D: [
    { pattern: 'major', keySignature: 2 },
    { pattern: 'naturalMinor', keySignature: -1 },
    { pattern: 'harmonicMinor', keySignature: -1 },
    { pattern: 'melodicMinor', keySignature: -1 },
    { pattern: 'majorArpeggio', keySignature: 2 },
    { pattern: 'minorArpeggio', keySignature: -1 },
    { pattern: 'dim7Arpeggio', keySignature: -1 },
  ],
}

/** Octaves every run spans. */
export const RUN_OCTAVES = 2

export interface RunNote extends SpelledNote {
  midi: number
}

export interface ScaleRun {
  tonic: TonicId
  pattern: ScalePatternDef
  keySignature: Fifths
  meter: Meter
  notes: RunNote[]
  /** Index of the top note (the turn from up to down). */
  topIndex: number
}

function spellStep(start: SpelledNote, step: Step, octaveShift: number): RunNote {
  const startLetter = LETTERS.indexOf(start.letter)
  const letterIndex = startLetter + step.letters
  const letter = LETTERS[letterIndex % 7]!
  const octave = start.octave + octaveShift + Math.floor(letterIndex / 7)
  const target = spellingPitchClass(start) + step.semitones
  // Smallest signed offset from the natural letter to the target pitch class.
  const accidental = pitchClass(target - LETTER_SEMITONES[letter] + 6) - 6
  const note: SpelledNote = { letter, accidental, octave }
  return { ...note, midi: noteToMidi(note) }
}

function ascending(start: SpelledNote, form: readonly Step[]): RunNote[] {
  const notes: RunNote[] = []
  for (let o = 0; o < RUN_OCTAVES; o++) {
    for (const step of form) notes.push(spellStep(start, step, o))
  }
  notes.push(spellStep(start, { letters: 0, semitones: 0 }, RUN_OCTAVES))
  return notes
}

/** The spelled notes of a run: up two octaves, then down, the top note once. */
export function buildRun(tonic: TonicId, pattern: ScalePatternId): RunNote[] {
  const def = SCALE_PATTERNS[pattern]
  const start = TONICS[tonic].start
  const letters = SCALE_CATALOGUE[tonic].find((e) => e.pattern === pattern)?.letters
  const spell = (form: readonly Step[]) =>
    letters ? form.map((step, i) => ({ ...step, letters: letters[i] ?? step.letters })) : form
  const up = ascending(start, spell(def.up))
  const down = ascending(start, spell(def.down ?? def.up))
    .slice(0, -1)
    .reverse()
  return [...up, ...down]
}

/** The catalogue entry for a run (its key signature), or the pattern's default. */
export function catalogueEntry(tonic: TonicId, pattern: ScalePatternId): CatalogueEntry {
  return (
    SCALE_CATALOGUE[tonic].find((e) => e.pattern === pattern) ?? {
      pattern,
      keySignature: keyFifths(TONICS[tonic].start, SCALE_PATTERNS[pattern].mode),
    }
  )
}

/** Everything needed to show, play and score one run. */
export function getRun(tonic: TonicId, pattern: ScalePatternId): ScaleRun {
  const def = SCALE_PATTERNS[pattern]
  const notes = buildRun(tonic, pattern)
  return {
    tonic,
    pattern: def,
    keySignature: catalogueEntry(tonic, pattern).keySignature,
    meter: def.meter,
    notes,
    topIndex: notes.length >> 1,
  }
}

export const PATTERN_GROUP_LABELS: Readonly<Record<PatternGroup, string>> = {
  major: 'Trưởng',
  minor: 'Thứ',
  arpeggio: 'Rải hợp âm',
}

export const PATTERN_GROUPS: readonly PatternGroup[] = ['major', 'minor', 'arpeggio']

export function isTonicId(value: unknown): value is TonicId {
  return typeof value === 'string' && value in TONICS
}

export function isScalePatternId(value: unknown): value is ScalePatternId {
  return typeof value === 'string' && value in SCALE_PATTERNS
}

/** "Sol thứ hoà âm", "Rải hợp âm A trưởng": the run's name with the tonic as shown in the UI. */
export function runTitle(pattern: ScalePatternId, tonicName: string): string {
  return SCALE_PATTERNS[pattern].title.replace('{T}', tonicName)
}
