import {
  LETTERS,
  LETTER_SEMITONES,
  noteToMidi,
  octaveOf,
  pitchClass,
  spellingPitchClass,
  type NoteSpelling,
  type SpelledNote,
} from './notes'

export type KeyId = 'G' | 'D' | 'A' | 'C' | 'F' | 'Bb'
export type Degree = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const DEGREES: readonly Degree[] = [1, 2, 3, 4, 5, 6, 7]

export interface MusicalKey {
  id: KeyId
  tonic: NoteSpelling
  mode: 'major'
  /** UI label. */
  label: string
}

export const KEYS: Readonly<Record<KeyId, MusicalKey>> = {
  G: { id: 'G', tonic: { letter: 'G', accidental: 0 }, mode: 'major', label: 'Sol trưởng (G)' },
  D: { id: 'D', tonic: { letter: 'D', accidental: 0 }, mode: 'major', label: 'Rê trưởng (D)' },
  A: { id: 'A', tonic: { letter: 'A', accidental: 0 }, mode: 'major', label: 'La trưởng (A)' },
  C: { id: 'C', tonic: { letter: 'C', accidental: 0 }, mode: 'major', label: 'Đô trưởng (C)' },
  F: { id: 'F', tonic: { letter: 'F', accidental: 0 }, mode: 'major', label: 'Fa trưởng (F)' },
  Bb: {
    id: 'Bb',
    tonic: { letter: 'B', accidental: -1 },
    mode: 'major',
    label: 'Si♭ trưởng (B♭)',
  },
}

/** Violin curriculum order (FR-ID-02): G, D, A first; C, F, B♭ later. */
export const KEY_ORDER: readonly KeyId[] = ['G', 'D', 'A', 'C', 'F', 'Bb']
/** Keys available in the MVP; the rest unlock in v1 together with minor keys. */
export const DEFAULT_UNLOCKED_KEYS: readonly KeyId[] = ['G', 'D', 'A']

/** Semitones above the tonic for each major-scale degree. */
const MAJOR_STEPS: Readonly<Record<Degree, number>> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }

function keyOf(key: KeyId | MusicalKey): MusicalKey {
  return typeof key === 'string' ? KEYS[key] : key
}

/** Correct spelling of a scale degree in the key: degree 7 of G major is F♯, degree 4 of F is B♭. */
export function degreeSpelling(key: KeyId | MusicalKey, degree: Degree): NoteSpelling {
  const { tonic } = keyOf(key)
  const letter = LETTERS[(LETTERS.indexOf(tonic.letter) + degree - 1) % 7]!
  const target = pitchClass(spellingPitchClass(tonic) + MAJOR_STEPS[degree])
  // Smallest signed offset from the natural letter to the target pitch class.
  const accidental = pitchClass(target - LETTER_SEMITONES[letter] + 6) - 6
  return { letter, accidental }
}

/** The seven degree spellings of the key, from the tonic. */
export function scaleSpellings(key: KeyId | MusicalKey): NoteSpelling[] {
  return DEGREES.map((d) => degreeSpelling(key, d))
}

/** MIDI note of the tonic in a given octave (G major, octave 3 → G3 = 55). */
export function tonicMidi(key: KeyId | MusicalKey, octave: number): number {
  return noteToMidi({ ...keyOf(key).tonic, octave })
}

/** MIDI note of a degree in the octave that starts at `tonic` (degree 7 sits just below the next tonic). */
export function degreeToMidi(degree: Degree, tonic: number): number {
  return tonic + MAJOR_STEPS[degree]
}

/** Scale degree of a MIDI note in the key, or null if the note is not diatonic. */
export function degreeOfMidi(key: KeyId | MusicalKey, midi: number): Degree | null {
  const offset = pitchClass(midi - spellingPitchClass(keyOf(key).tonic))
  return DEGREES.find((d) => MAJOR_STEPS[d] === offset) ?? null
}

/** Spells a diatonic MIDI note using the key signature (70 in F major → B♭4, not A♯4). */
export function spellInKey(key: KeyId | MusicalKey, midi: number): SpelledNote | null {
  const degree = degreeOfMidi(key, midi)
  if (degree === null) return null
  const spelling = degreeSpelling(key, degree)
  return { ...spelling, octave: octaveOf(midi, spelling) }
}

/** A chord as MIDI notes, lowest first. */
export type Chord = readonly number[]

/**
 * I–IV–V–I cadence that establishes the key before an identification trial (FR-ID-01).
 * Bass in the octave below `tonic`, three upper voices with smooth voice leading:
 * I = 1-3-5, IV = 1-4-6, V = 7-2-5 (leading tone below the tonic), I = 1-3-5.
 */
export function cadence(tonic: number): Chord[] {
  const d = (degree: Degree, octaveShift = 0) => degreeToMidi(degree, tonic) + 12 * octaveShift
  const tonicChord: Chord = [d(1, -1), d(1), d(3), d(5)]
  const subdominant: Chord = [d(4, -1), d(1), d(4), d(6)]
  const dominant: Chord = [d(5, -1), d(7, -1), d(2), d(5)]
  return [tonicChord, subdominant, dominant, tonicChord]
}
