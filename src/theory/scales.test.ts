import { describe, expect, it } from 'vitest'
import { firstPositionFingering } from '../training/scale'
import {
  describeSignature,
  keyFifths,
  signatureAccidentals,
  signatureAlteration,
} from './keySignature'
import { formatNote, noteToMidi, parseNote } from './notes'
import {
  PATTERN_GROUPS,
  SCALE_CATALOGUE,
  SCALE_PATTERNS,
  TONICS,
  TONIC_ORDER,
  buildRun,
  catalogueEntry,
  getRun,
  isScalePatternId,
  isTonicId,
  runTitle,
  type ScalePatternId,
  type TonicId,
} from './scales'

const text = (tonic: TonicId, pattern: ScalePatternId) =>
  buildRun(tonic, pattern)
    .map((n) => formatNote(n))
    .join(' ')

describe('key signatures (FR-SC-02)', () => {
  it('counts fifths for major and minor keys', () => {
    const G = { letter: 'G', accidental: 0 } as const
    const A = { letter: 'A', accidental: 0 } as const
    expect(keyFifths(G, 'major')).toBe(1)
    expect(keyFifths(G, 'minor')).toBe(-2)
    expect(keyFifths(A, 'major')).toBe(3)
    expect(keyFifths(A, 'minor')).toBe(0)
    expect(keyFifths({ letter: 'B', accidental: -1 }, 'major')).toBe(-2)
    expect(keyFifths({ letter: 'F', accidental: 0 }, 'major')).toBe(-1)
    expect(keyFifths({ letter: 'D', accidental: 0 }, 'minor')).toBe(-1)
  })

  it('lists signature accidentals in engraving order', () => {
    expect(signatureAccidentals(1).map((s) => formatNote(s))).toEqual(['F♯'])
    expect(signatureAccidentals(3).map((s) => formatNote(s))).toEqual(['F♯', 'C♯', 'G♯'])
    expect(signatureAccidentals(-2).map((s) => formatNote(s))).toEqual(['B♭', 'E♭'])
    expect(signatureAccidentals(0)).toEqual([])
    expect(() => signatureAccidentals(8)).toThrow(RangeError)
    expect(() => signatureAccidentals(1.5)).toThrow(RangeError)
  })

  it('gives each letter its alteration', () => {
    expect(signatureAlteration(-2, 'B')).toBe(-1)
    expect(signatureAlteration(-2, 'E')).toBe(-1)
    expect(signatureAlteration(-2, 'A')).toBe(0)
    expect(signatureAlteration(3, 'G')).toBe(1)
    expect(signatureAlteration(3, 'D')).toBe(0)
  })

  it('describes signatures in Vietnamese', () => {
    expect(describeSignature(-2)).toBe('2 dấu giáng, B♭ E♭')
    expect(describeSignature(1)).toBe('1 dấu thăng, F♯')
    expect(describeSignature(3)).toBe('3 dấu thăng, F♯ C♯ G♯')
    expect(describeSignature(0)).toBe('không có dấu hoá')
  })
})

describe('run notes and spellings (FR-SC-01)', () => {
  const RUNS: Record<TonicId, Record<ScalePatternId, string>> = {
    G: {
      major:
        'G3 A3 B3 C4 D4 E4 F♯4 G4 A4 B4 C5 D5 E5 F♯5 G5 F♯5 E5 D5 C5 B4 A4 G4 F♯4 E4 D4 C4 B3 A3 G3',
      naturalMinor:
        'G3 A3 B♭3 C4 D4 E♭4 F4 G4 A4 B♭4 C5 D5 E♭5 F5 G5 F5 E♭5 D5 C5 B♭4 A4 G4 F4 E♭4 D4 C4 B♭3 A3 G3',
      harmonicMinor:
        'G3 A3 B♭3 C4 D4 E♭4 F♯4 G4 A4 B♭4 C5 D5 E♭5 F♯5 G5 F♯5 E♭5 D5 C5 B♭4 A4 G4 F♯4 E♭4 D4 C4 B♭3 A3 G3',
      melodicMinor:
        'G3 A3 B♭3 C4 D4 E4 F♯4 G4 A4 B♭4 C5 D5 E5 F♯5 G5 F5 E♭5 D5 C5 B♭4 A4 G4 F4 E♭4 D4 C4 B♭3 A3 G3',
      majorArpeggio: 'G3 B3 D4 G4 B4 D5 G5 D5 B4 G4 D4 B3 G3',
      minorArpeggio: 'G3 B♭3 D4 G4 B♭4 D5 G5 D5 B♭4 G4 D4 B♭3 G3',
      dim7Arpeggio: 'G3 B♭3 C♯4 E4 G4 B♭4 C♯5 E5 G5 E5 C♯5 B♭4 G4 E4 C♯4 B♭3 G3',
    },
    A: {
      major:
        'A3 B3 C♯4 D4 E4 F♯4 G♯4 A4 B4 C♯5 D5 E5 F♯5 G♯5 A5 G♯5 F♯5 E5 D5 C♯5 B4 A4 G♯4 F♯4 E4 D4 C♯4 B3 A3',
      naturalMinor:
        'A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 G5 F5 E5 D5 C5 B4 A4 G4 F4 E4 D4 C4 B3 A3',
      harmonicMinor:
        'A3 B3 C4 D4 E4 F4 G♯4 A4 B4 C5 D5 E5 F5 G♯5 A5 G♯5 F5 E5 D5 C5 B4 A4 G♯4 F4 E4 D4 C4 B3 A3',
      melodicMinor:
        'A3 B3 C4 D4 E4 F♯4 G♯4 A4 B4 C5 D5 E5 F♯5 G♯5 A5 G5 F5 E5 D5 C5 B4 A4 G4 F4 E4 D4 C4 B3 A3',
      majorArpeggio: 'A3 C♯4 E4 A4 C♯5 E5 A5 E5 C♯5 A4 E4 C♯4 A3',
      minorArpeggio: 'A3 C4 E4 A4 C5 E5 A5 E5 C5 A4 E4 C4 A3',
      dim7Arpeggio: 'A3 C4 D♯4 F♯4 A4 C5 D♯5 F♯5 A5 F♯5 D♯5 C5 A4 F♯4 D♯4 C4 A3',
    },
    B: {
      major:
        'B3 C♯4 D♯4 E4 F♯4 G♯4 A♯4 B4 C♯5 D♯5 E5 F♯5 G♯5 A♯5 B5 A♯5 G♯5 F♯5 E5 D♯5 C♯5 B4 A♯4 G♯4 F♯4 E4 D♯4 C♯4 B3',
      naturalMinor:
        'B3 C♯4 D4 E4 F♯4 G4 A4 B4 C♯5 D5 E5 F♯5 G5 A5 B5 A5 G5 F♯5 E5 D5 C♯5 B4 A4 G4 F♯4 E4 D4 C♯4 B3',
      harmonicMinor:
        'B3 C♯4 D4 E4 F♯4 G4 A♯4 B4 C♯5 D5 E5 F♯5 G5 A♯5 B5 A♯5 G5 F♯5 E5 D5 C♯5 B4 A♯4 G4 F♯4 E4 D4 C♯4 B3',
      melodicMinor:
        'B3 C♯4 D4 E4 F♯4 G♯4 A♯4 B4 C♯5 D5 E5 F♯5 G♯5 A♯5 B5 A5 G5 F♯5 E5 D5 C♯5 B4 A4 G4 F♯4 E4 D4 C♯4 B3',
      majorArpeggio: 'B3 D♯4 F♯4 B4 D♯5 F♯5 B5 F♯5 D♯5 B4 F♯4 D♯4 B3',
      minorArpeggio: 'B3 D4 F♯4 B4 D5 F♯5 B5 F♯5 D5 B4 F♯4 D4 B3',
      dim7Arpeggio: 'B3 D4 F4 G♯4 B4 D5 F5 G♯5 B5 G♯5 F5 D5 B4 G♯4 F4 D4 B3',
    },
    C: {
      major:
        'C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5 A5 B5 C6 B5 A5 G5 F5 E5 D5 C5 B4 A4 G4 F4 E4 D4 C4',
      naturalMinor:
        'C4 D4 E♭4 F4 G4 A♭4 B♭4 C5 D5 E♭5 F5 G5 A♭5 B♭5 C6 B♭5 A♭5 G5 F5 E♭5 D5 C5 B♭4 A♭4 G4 F4 E♭4 D4 C4',
      harmonicMinor:
        'C4 D4 E♭4 F4 G4 A♭4 B4 C5 D5 E♭5 F5 G5 A♭5 B5 C6 B5 A♭5 G5 F5 E♭5 D5 C5 B4 A♭4 G4 F4 E♭4 D4 C4',
      melodicMinor:
        'C4 D4 E♭4 F4 G4 A4 B4 C5 D5 E♭5 F5 G5 A5 B5 C6 B♭5 A♭5 G5 F5 E♭5 D5 C5 B♭4 A♭4 G4 F4 E♭4 D4 C4',
      majorArpeggio: 'C4 E4 G4 C5 E5 G5 C6 G5 E5 C5 G4 E4 C4',
      minorArpeggio: 'C4 E♭4 G4 C5 E♭5 G5 C6 G5 E♭5 C5 G4 E♭4 C4',
      dim7Arpeggio: 'C4 E♭4 F♯4 A4 C5 E♭5 F♯5 A5 C6 A5 F♯5 E♭5 C5 A4 F♯4 E♭4 C4',
    },
    D: {
      major:
        'D4 E4 F♯4 G4 A4 B4 C♯5 D5 E5 F♯5 G5 A5 B5 C♯6 D6 C♯6 B5 A5 G5 F♯5 E5 D5 C♯5 B4 A4 G4 F♯4 E4 D4',
      naturalMinor:
        'D4 E4 F4 G4 A4 B♭4 C5 D5 E5 F5 G5 A5 B♭5 C6 D6 C6 B♭5 A5 G5 F5 E5 D5 C5 B♭4 A4 G4 F4 E4 D4',
      harmonicMinor:
        'D4 E4 F4 G4 A4 B♭4 C♯5 D5 E5 F5 G5 A5 B♭5 C♯6 D6 C♯6 B♭5 A5 G5 F5 E5 D5 C♯5 B♭4 A4 G4 F4 E4 D4',
      melodicMinor:
        'D4 E4 F4 G4 A4 B4 C♯5 D5 E5 F5 G5 A5 B5 C♯6 D6 C6 B♭5 A5 G5 F5 E5 D5 C5 B♭4 A4 G4 F4 E4 D4',
      majorArpeggio: 'D4 F♯4 A4 D5 F♯5 A5 D6 A5 F♯5 D5 A4 F♯4 D4',
      minorArpeggio: 'D4 F4 A4 D5 F5 A5 D6 A5 F5 D5 A4 F4 D4',
      dim7Arpeggio: 'D4 F4 G♯4 B4 D5 F5 G♯5 B5 D6 B5 G♯5 F5 D5 B4 G♯4 F4 D4',
    },
  }

  for (const tonic of TONIC_ORDER) {
    for (const { pattern } of SCALE_CATALOGUE[tonic]) {
      it(`${tonic} ${pattern}`, () => {
        expect(text(tonic, pattern)).toBe(RUNS[tonic][pattern])
      })
    }
  }

  it('has seven patterns per tonic, 35 runs in all', () => {
    expect(TONIC_ORDER).toEqual(['G', 'A', 'B', 'C', 'D'])
    for (const t of TONIC_ORDER) expect(SCALE_CATALOGUE[t]).toHaveLength(7)
    expect(Object.keys(SCALE_PATTERNS)).toHaveLength(7)
    expect(
      PATTERN_GROUPS.flatMap((g) => Object.values(SCALE_PATTERNS).filter((p) => p.group === g)),
    ).toHaveLength(7)
  })

  it('carries midi numbers that match the spelling', () => {
    for (const t of TONIC_ORDER) {
      for (const { pattern } of SCALE_CATALOGUE[t]) {
        for (const n of buildRun(t, pattern)) expect(n.midi).toBe(noteToMidi(n))
      }
    }
  })

  it('stays in first position, G3 to B5, with a fingering for every note (G, A, B)', () => {
    const low = noteToMidi(parseNote('G3'))
    const high = noteToMidi(parseNote('B5'))
    for (const t of TONIC_ORDER.filter((t) => !TONICS[t].shifts)) {
      for (const { pattern } of SCALE_CATALOGUE[t]) {
        for (const n of buildRun(t, pattern)) {
          expect(n.midi).toBeGreaterThanOrEqual(low)
          expect(n.midi).toBeLessThanOrEqual(high)
          expect(firstPositionFingering(n.midi)).not.toBeNull()
        }
      }
    }
  })

  it('marks C and D, whose top octave reaches C6 and D6, as shifting to 3rd position', () => {
    expect(TONIC_ORDER.filter((t) => TONICS[t].shifts)).toEqual(['C', 'D'])
    const top = (t: TonicId) => Math.max(...buildRun(t, 'major').map((n) => n.midi))
    expect(top('C')).toBe(noteToMidi(parseNote('C6')))
    expect(top('D')).toBe(noteToMidi(parseNote('D6')))
  })

  it('goes up two octaves and back with the top note once', () => {
    const run = getRun('G', 'major')
    expect(run.notes).toHaveLength(29)
    expect(run.topIndex).toBe(14)
    expect(run.notes[run.topIndex]!.midi - run.notes[0]!.midi).toBe(24)
    expect(getRun('A', 'majorArpeggio').notes).toHaveLength(13)
    expect(getRun('A', 'dim7Arpeggio').notes).toHaveLength(17)
    expect(getRun('A', 'dim7Arpeggio').topIndex).toBe(8)
  })
})

describe('catalogue key signatures and meters (FR-SC-02, FR-SC-07)', () => {
  it('defaults every run to the signature of its own key', () => {
    for (const t of TONIC_ORDER) {
      for (const e of SCALE_CATALOGUE[t]) {
        expect(e.keySignature).toBe(keyFifths(TONICS[t].start, SCALE_PATTERNS[e.pattern].mode))
      }
    }
    expect(getRun('G', 'major').keySignature).toBe(1)
    expect(getRun('G', 'harmonicMinor').keySignature).toBe(-2)
    expect(getRun('G', 'minorArpeggio').keySignature).toBe(-2)
    expect(getRun('G', 'dim7Arpeggio').keySignature).toBe(-2)
    expect(getRun('A', 'major').keySignature).toBe(3)
    expect(getRun('A', 'melodicMinor').keySignature).toBe(0)
  })

  it('uses 4/4 for scales and the diminished seventh, 3/4 for three-note arpeggios', () => {
    expect(getRun('G', 'major').meter.beats).toBe(4)
    expect(getRun('G', 'melodicMinor').meter.beats).toBe(4)
    expect(getRun('G', 'majorArpeggio').meter.beats).toBe(3)
    expect(getRun('A', 'minorArpeggio').meter.beats).toBe(3)
    expect(getRun('A', 'dim7Arpeggio').meter.beats).toBe(4)
  })

  it('looks up the catalogue entry of a run', () => {
    expect(catalogueEntry('G', 'major')).toEqual({ pattern: 'major', keySignature: 1 })
  })

  it('names runs with the tonic as shown', () => {
    expect(runTitle('harmonicMinor', 'Sol')).toBe('Sol thứ hoà âm')
    expect(runTitle('majorArpeggio', 'A')).toBe('Rải hợp âm A trưởng')
    expect(runTitle('dim7Arpeggio', 'La')).toBe('Rải hợp âm 7 giảm từ La')
  })

  it('recognises ids', () => {
    expect(isTonicId('G')).toBe(true)
    expect(isTonicId('D')).toBe(true)
    expect(isTonicId('E')).toBe(false)
    expect(isScalePatternId('melodicMinor')).toBe(true)
    expect(isScalePatternId('dominant7')).toBe(false)
    expect(isScalePatternId(3)).toBe(false)
  })
})
