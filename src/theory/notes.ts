import { DEFAULT_A4_HZ, hzToMidi } from './pitch'

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B'
export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/** Semitones above C for each natural letter. */
export const LETTER_SEMITONES: Readonly<Record<Letter, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** A pitch class with its spelling, e.g. F♯ (letter F, accidental +1). */
export interface NoteSpelling {
  letter: Letter
  /** Semitone offset from the natural letter: -2 (𝄫) … +2 (𝄪). */
  accidental: number
}

/** A spelled pitch in scientific pitch notation: C4 = middle C = MIDI 60. */
export interface SpelledNote extends NoteSpelling {
  octave: number
}

/** Note naming shown in the UI (FR-ST-01): C D E … or Đô Rê Mi … */
export type NoteNaming = 'letter' | 'solfege'
export type AccidentalPreference = 'sharp' | 'flat'

const SOLFEGE: Readonly<Record<Letter, string>> = {
  C: 'Đô',
  D: 'Rê',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
}

const ACCIDENTAL_SYMBOLS: Readonly<Record<string, string>> = {
  '-2': '𝄫',
  '-1': '♭',
  '0': '',
  '1': '♯',
  '2': '𝄪',
}

const ACCIDENTAL_INPUT: Readonly<Record<string, number>> = {
  '': 0,
  '#': 1,
  '♯': 1,
  '##': 2,
  '♯♯': 2,
  x: 2,
  '𝄪': 2,
  b: -1,
  '♭': -1,
  bb: -2,
  '♭♭': -2,
  '𝄫': -2,
}

const NOTE_PATTERN = /^([A-Ga-g])(##|bb|#|b|♯♯|♭♭|♯|♭|x|𝄪|𝄫)?(-?\d+)$/u

/** Parses "A4", "F#5", "Bb3", "B♭3", "C-1". Throws on anything else. */
export function parseNote(text: string): SpelledNote {
  const match = NOTE_PATTERN.exec(text.trim())
  if (!match) throw new SyntaxError(`Invalid note name: "${text}"`)
  const [, letter = '', accidental = '', octave = ''] = match
  return {
    letter: letter.toUpperCase() as Letter,
    accidental: ACCIDENTAL_INPUT[accidental] ?? 0,
    octave: Number.parseInt(octave, 10),
  }
}

/** MIDI note number of a spelled note: Cb4 = 59, B#3 = 60. */
export function noteToMidi(note: SpelledNote | string): number {
  const n = typeof note === 'string' ? parseNote(note) : note
  return (n.octave + 1) * 12 + LETTER_SEMITONES[n.letter] + n.accidental
}

/** Pitch class 0–11 (C = 0) of a MIDI note, also for negative numbers. */
export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12
}

/** Pitch class 0–11 of a spelling (F♯ → 6, C♭ → 11). */
export function spellingPitchClass(spelling: NoteSpelling): number {
  return pitchClass(LETTER_SEMITONES[spelling.letter] + spelling.accidental)
}

type SpellingTable = readonly (readonly [Letter, number])[]

const SHARP_SPELLINGS: SpellingTable = [
  ['C', 0],
  ['C', 1],
  ['D', 0],
  ['D', 1],
  ['E', 0],
  ['F', 0],
  ['F', 1],
  ['G', 0],
  ['G', 1],
  ['A', 0],
  ['A', 1],
  ['B', 0],
]

const FLAT_SPELLINGS: SpellingTable = [
  ['C', 0],
  ['D', -1],
  ['D', 0],
  ['E', -1],
  ['E', 0],
  ['F', 0],
  ['G', -1],
  ['G', 0],
  ['A', -1],
  ['A', 0],
  ['B', -1],
  ['B', 0],
]

/** Spells an integer MIDI note without key context (61 → C♯4 or D♭4). */
export function spellMidi(midi: number, prefer: AccidentalPreference = 'sharp'): SpelledNote {
  if (!Number.isInteger(midi)) throw new RangeError(`midi must be an integer, got ${midi}`)
  const table = prefer === 'sharp' ? SHARP_SPELLINGS : FLAT_SPELLINGS
  const [letter, accidental] = table[pitchClass(midi)]!
  return { letter, accidental, octave: octaveOf(midi, { letter, accidental }) }
}

/** Octave number that spells `midi` with the given letter (handles B♯ / C♭ crossings). */
export function octaveOf(midi: number, spelling: NoteSpelling): number {
  return Math.round((midi - LETTER_SEMITONES[spelling.letter] - spelling.accidental) / 12) - 1
}

export interface FormatNoteOptions {
  naming?: NoteNaming
  /** Show the octave number when the note has one. Default true. */
  withOctave?: boolean
}

/** Display text: "F♯4", "Fa♯4", "Si♭". */
export function formatNote(
  note: NoteSpelling | SpelledNote,
  { naming = 'letter', withOctave = true }: FormatNoteOptions = {},
): string {
  const name = naming === 'solfege' ? SOLFEGE[note.letter] : note.letter
  const accidental = ACCIDENTAL_SYMBOLS[String(note.accidental)]
  if (accidental === undefined) {
    throw new RangeError(`Unsupported accidental: ${note.accidental}`)
  }
  const octave = withOctave && 'octave' in note ? String(note.octave) : ''
  return `${name}${accidental}${octave}`
}

export interface NearestNote {
  midi: number
  note: SpelledNote
  /** Offset from the equal-tempered note, in (-50, +50]. Positive = sharp. */
  cents: number
}

/** Nearest equal-tempered note to a frequency, with the deviation in cents (tuner readout). */
export function hzToNearestNote(
  hz: number,
  a4Hz: number = DEFAULT_A4_HZ,
  prefer: AccidentalPreference = 'sharp',
): NearestNote {
  const exact = hzToMidi(hz, a4Hz)
  // Round half down so the reported offset stays within (-50, +50].
  const midi = Math.ceil(exact - 0.5)
  return { midi, note: spellMidi(midi, prefer), cents: (exact - midi) * 100 }
}
