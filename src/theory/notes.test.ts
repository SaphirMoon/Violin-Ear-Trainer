import { describe, expect, it } from 'vitest'
import {
  formatNote,
  hzToNearestNote,
  noteToMidi,
  octaveOf,
  parseNote,
  pitchClass,
  spellMidi,
  spellingPitchClass,
} from './notes'
import { hzFromCents } from './pitch'

describe('parseNote', () => {
  it('parses letters, accidentals and octaves', () => {
    expect(parseNote('A4')).toEqual({ letter: 'A', accidental: 0, octave: 4 })
    expect(parseNote('f#5')).toEqual({ letter: 'F', accidental: 1, octave: 5 })
    expect(parseNote('Bb3')).toEqual({ letter: 'B', accidental: -1, octave: 3 })
    expect(parseNote('B♭3')).toEqual({ letter: 'B', accidental: -1, octave: 3 })
    expect(parseNote('C♯4')).toEqual({ letter: 'C', accidental: 1, octave: 4 })
    expect(parseNote('Ebb4')).toEqual({ letter: 'E', accidental: -2, octave: 4 })
    expect(parseNote('Fx4')).toEqual({ letter: 'F', accidental: 2, octave: 4 })
    expect(parseNote(' C-1 ')).toEqual({ letter: 'C', accidental: 0, octave: -1 })
  })

  it('rejects malformed names', () => {
    for (const bad of ['H4', 'A', '4', 'A#', 'A4x', '', 'A###4']) {
      expect(() => parseNote(bad), bad).toThrow(SyntaxError)
    }
  })
})

describe('noteToMidi', () => {
  it('uses scientific pitch notation', () => {
    expect(noteToMidi('C4')).toBe(60)
    expect(noteToMidi('A4')).toBe(69)
    expect(noteToMidi('G3')).toBe(55)
    expect(noteToMidi('E7')).toBe(100)
    expect(noteToMidi('C-1')).toBe(0)
  })

  it('handles accidentals that cross the octave boundary', () => {
    expect(noteToMidi('Cb4')).toBe(59)
    expect(noteToMidi('B#3')).toBe(60)
    expect(noteToMidi({ letter: 'F', accidental: 1, octave: 4 })).toBe(66)
  })
})

describe('pitch classes', () => {
  it('wraps negative numbers', () => {
    expect(pitchClass(61)).toBe(1)
    expect(pitchClass(-1)).toBe(11)
  })

  it('reads spellings', () => {
    expect(spellingPitchClass({ letter: 'F', accidental: 1 })).toBe(6)
    expect(spellingPitchClass({ letter: 'C', accidental: -1 })).toBe(11)
  })
})

describe('spellMidi', () => {
  it('spells black keys by preference', () => {
    expect(spellMidi(61)).toEqual({ letter: 'C', accidental: 1, octave: 4 })
    expect(spellMidi(61, 'flat')).toEqual({ letter: 'D', accidental: -1, octave: 4 })
    expect(spellMidi(0)).toEqual({ letter: 'C', accidental: 0, octave: -1 })
  })

  it('round-trips every MIDI note with both preferences', () => {
    for (let m = 0; m <= 127; m++) {
      expect(noteToMidi(spellMidi(m))).toBe(m)
      expect(noteToMidi(spellMidi(m, 'flat'))).toBe(m)
    }
  })

  it('rejects fractional input', () => {
    expect(() => spellMidi(60.5)).toThrow(RangeError)
  })
})

describe('octaveOf', () => {
  it('assigns the octave of the written letter', () => {
    expect(octaveOf(60, { letter: 'B', accidental: 1 })).toBe(3)
    expect(octaveOf(59, { letter: 'C', accidental: -1 })).toBe(4)
  })
})

describe('formatNote', () => {
  const fSharp4 = { letter: 'F', accidental: 1, octave: 4 } as const
  const bFlat = { letter: 'B', accidental: -1 } as const

  it('formats letter names', () => {
    expect(formatNote(fSharp4)).toBe('F♯4')
    expect(formatNote(fSharp4, { withOctave: false })).toBe('F♯')
    expect(formatNote(bFlat)).toBe('B♭')
    expect(formatNote({ letter: 'E', accidental: -2, octave: 4 })).toBe('E𝄫4')
  })

  it('formats Vietnamese solfège names', () => {
    expect(formatNote(fSharp4, { naming: 'solfege' })).toBe('Fa♯4')
    expect(formatNote(bFlat, { naming: 'solfege' })).toBe('Si♭')
    expect(formatNote({ letter: 'C', accidental: 0, octave: 5 }, { naming: 'solfege' })).toBe('Đô5')
  })

  it('rejects accidentals beyond double sharp/flat', () => {
    expect(() => formatNote({ letter: 'C', accidental: 3 })).toThrow(RangeError)
  })
})

describe('hzToNearestNote', () => {
  it('reports the deviation from the nearest note', () => {
    const r = hzToNearestNote(445)
    expect(r.midi).toBe(69)
    expect(r.note).toEqual({ letter: 'A', accidental: 0, octave: 4 })
    expect(r.cents).toBeCloseTo(19.56, 2)
  })

  it('handles flat readings and neighbouring notes', () => {
    expect(hzToNearestNote(hzFromCents(440, -30)).cents).toBeCloseTo(-30, 9)
    const up = hzToNearestNote(hzFromCents(440, 60))
    expect(up.midi).toBe(70)
    expect(up.cents).toBeCloseTo(-40, 9)
    expect(hzToNearestNote(hzFromCents(440, 60), 440, 'flat').note.letter).toBe('B')
  })

  it('keeps the offset within (-50, +50]', () => {
    expect(hzToNearestNote(hzFromCents(440, 50)).midi).toBe(69)
    expect(hzToNearestNote(hzFromCents(440, -50)).midi).toBe(68)
  })

  it('respects the concert pitch', () => {
    const r = hzToNearestNote(442, 442)
    expect(r.midi).toBe(69)
    expect(r.cents).toBeCloseTo(0, 9)
  })
})
