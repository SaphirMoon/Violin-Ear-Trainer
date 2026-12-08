import type { Letter, NoteSpelling } from './notes'

/**
 * Key signatures counted in fifths around the circle: +1 = one sharp (G major / E minor),
 * −2 = two flats (B♭ major / G minor), 0 = none (C major / A minor).
 */
export type Fifths = number
export type Mode = 'major' | 'minor'

/** Order in which sharps are added to a signature. */
export const SHARP_ORDER: readonly Letter[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B']
/** Order in which flats are added (the sharp order reversed). */
export const FLAT_ORDER: readonly Letter[] = ['B', 'E', 'A', 'D', 'G', 'C', 'F']

/** Position of each natural major key on the circle of fifths. */
const LETTER_FIFTHS: Readonly<Record<Letter, number>> = {
  F: -1,
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
}

/** Signature of a key: G major → 1, G minor → −2, A major → 3, A minor → 0. */
export function keyFifths(tonic: NoteSpelling, mode: Mode): Fifths {
  const major = LETTER_FIFTHS[tonic.letter] + 7 * tonic.accidental
  // The relative major of a minor key lies three fifths above its tonic.
  return mode === 'major' ? major : major - 3
}

function assertFifths(fifths: Fifths): void {
  if (!Number.isInteger(fifths) || Math.abs(fifths) > 7) {
    throw new RangeError(`A key signature has −7…7 fifths, got ${fifths}`)
  }
}

/** The accidentals written in the signature, in engraving order (2 → F♯ C♯, −2 → B♭ E♭). */
export function signatureAccidentals(fifths: Fifths): NoteSpelling[] {
  assertFifths(fifths)
  if (fifths >= 0) return SHARP_ORDER.slice(0, fifths).map((letter) => ({ letter, accidental: 1 }))
  return FLAT_ORDER.slice(0, -fifths).map((letter) => ({ letter, accidental: -1 }))
}

/** Alteration the signature gives a letter: +1 (sharp), −1 (flat) or 0. */
export function signatureAlteration(fifths: Fifths, letter: Letter): number {
  return signatureAccidentals(fifths).find((s) => s.letter === letter)?.accidental ?? 0
}

/** "2 dấu giáng, B♭ E♭", "1 dấu thăng, F♯", "không có dấu hoá" (UI text). */
export function describeSignature(fifths: Fifths): string {
  const marks = signatureAccidentals(fifths)
  if (marks.length === 0) return 'không có dấu hoá'
  const kind = fifths > 0 ? 'dấu thăng' : 'dấu giáng'
  const symbol = fifths > 0 ? '♯' : '♭'
  return `${marks.length} ${kind}, ${marks.map((m) => m.letter + symbol).join(' ')}`
}
