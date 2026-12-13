import { describe, expect, it } from 'vitest'
import { layoutEvents } from './notation'
import { parsePiece, pieceNotes, pieceNotesPerBeat, pieceTimelineEvents } from './pieceText'

const FOUR = { beats: 4 } as const
const THREE = { beats: 3 } as const

describe('parsePiece (FR-SC-12)', () => {
  it('reads letters, solfège, accidentals, lengths and rests', () => {
    const { events, errors } = parsePiece('C4 e4:2 F#5:8 Bb4:8 | Sol4:2. -:4 | Rê5:1', FOUR)
    expect(errors).toEqual([])
    expect(events.map((e) => e.beats)).toEqual([1, 2, 0.5, 0.5, 3, 1, 4])
    expect(pieceNotes(events).map((n) => n.midi)).toEqual([60, 64, 78, 70, 67, 74])
    expect(events[2]!.note).toMatchObject({ letter: 'F', accidental: 1, octave: 5 })
    expect(events[3]!.note).toMatchObject({ letter: 'B', accidental: -1 })
    expect(events[5]!.note).toBeNull()
  })

  it('accepts accents, ♯ ♭, double accidentals, commas and line breaks', () => {
    const { events, errors } = parsePiece('Đô4, Mi♭4\nfa##4 sib4 Son4 la4:4. r:8', FOUR)
    expect(errors).toEqual([])
    expect(pieceNotes(events).map((n) => n.midi)).toEqual([60, 63, 67, 70, 67, 69])
    expect(events.at(-1)).toEqual({ note: null, beats: 0.5 })
  })

  it('names what it cannot read', () => {
    const { errors } = parsePiece('C4 H4 E4:3 C9 G2', FOUR)
    expect(errors.map((e) => [e.position, e.token])).toEqual([
      [2, 'H4'],
      [3, 'E4:3'],
      [4, 'C9'],
      [5, 'G2'],
    ])
    expect(errors[0]!.message).toContain('Không hiểu')
    expect(errors[1]!.message).toContain('trường độ')
    expect(errors[3]!.message).toContain('ngoài tầm')
  })

  it('keeps counting the bar past a length it does not take', () => {
    const { errors } = parsePiece('C4:16 D4:16 E4:16 F4:16 G4 A4 B4 | C5:8. D5:16 E5:2.', FOUR)
    expect(errors.map((e) => e.token)).toEqual([
      'C4:16',
      'D4:16',
      'E4:16',
      'F4:16',
      'C5:8.',
      'D5:16',
    ])
  })

  it('checks barlines and notes that would cross them', () => {
    expect(parsePiece('C4 D4 E4 | F4', FOUR).errors[0]!.message).toBe('Ô nhịp 1 mới có 3/4 phách.')
    expect(parsePiece('C4 D4 E4:2', THREE).errors[0]!.message).toContain('vượt qua vạch nhịp')
    expect(parsePiece('C4:1', THREE).errors).toHaveLength(1)
    // A barline after a complete bar, at the start or twice in a row is fine.
    expect(parsePiece('| C4 D4 E4 | | F4:2. |', THREE).errors).toEqual([])
    expect(parsePiece('', FOUR).errors[0]!.message).toBe('Chưa có nốt nào.')
    expect(parsePiece('-:1', FOUR).errors[0]!.message).toBe('Chưa có nốt nào.')
  })

  it('bounds the tempo by the shortest note', () => {
    expect(pieceNotesPerBeat(parsePiece('C4 D4:2', FOUR).events)).toBe(1)
    expect(pieceNotesPerBeat(parsePiece('C4:8 D4:8', FOUR).events)).toBe(2)
  })
})

describe('layoutEvents with a typed piece', () => {
  // Opening of a Hohmann study in C major (3rd position): quarters, halves, a final rest.
  const piece = parsePiece(
    'C4 E4 G4:2 | E4 G4 C5:2 | G4:8 C5:8 E5 G5 E5 | F5 E5 D5 C5 | C5:2 -:2',
    FOUR,
  )

  it('draws notes and rests with their lengths and numbers only the notes', () => {
    expect(piece.errors).toEqual([])
    const layout = layoutEvents(piece.events, { meter: FOUR, keySignature: 0, widthPx: 900 })
    const notes = layout.lines.flatMap((l) => l.notes)
    expect(notes.map((n) => n.index)).toEqual([...Array(16).keys()])
    expect(notes[2]!.value).toBe('half')
    expect(notes[6]!.value).toBe('eighth')
    expect(notes.at(-1)!.value).toBe('half')
    const rests = layout.lines.flatMap((l) => l.rests)
    expect(rests).toHaveLength(1)
    expect(rests[0]!.value).toBe('half')
    expect(rests[0]!.x).toBeGreaterThan(notes.at(-1)!.x)
    // G4–C5 eighths share a beam; five bars, the last one final.
    expect(layout.lines.flatMap((l) => l.beams)).toHaveLength(1)
    const barlines = layout.lines.flatMap((l) => l.barlines)
    expect(barlines).toHaveLength(5)
    expect(barlines.at(-1)!.final).toBe(true)
  })

  it('writes a rest that fills its bar as a whole rest', () => {
    const { events } = parsePiece('C4 D4 E4 | -:2.', THREE)
    const layout = layoutEvents(events, { meter: THREE, keySignature: 0, widthPx: 600 })
    expect(layout.lines[0]!.rests[0]!.value).toBe('whole')
  })

  it('writes accidentals against the key signature', () => {
    const { events } = parsePiece('F4 F#4 F#4 | F4', { beats: 3 })
    const layout = layoutEvents(events, { meter: THREE, keySignature: 1, widthPx: 600 })
    expect(layout.lines[0]!.notes.map((n) => n.accidental)).toEqual([
      'natural',
      'sharp',
      null,
      'natural',
    ])
  })
})

describe('ties (~)', () => {
  const piece = parsePiece('C4 E4 G4:2~ | G4:8 A4:8 B4:2. | C5:2.~ C5:8 -:8', FOUR)

  it('plays and scores a tied chain as one note', () => {
    expect(piece.errors).toEqual([])
    expect(pieceNotes(piece.events).map((n) => n.midi)).toEqual([60, 64, 67, 69, 71, 72])
    expect(pieceTimelineEvents(piece.events)).toEqual([
      { beats: 1, rest: false },
      { beats: 1, rest: false },
      { beats: 2.5, rest: false },
      { beats: 0.5, rest: false },
      { beats: 3, rest: false },
      { beats: 3.5, rest: false },
      { beats: 0.5, rest: true },
    ])
  })

  it('draws both noteheads with the same index and a tie, across a line break too', () => {
    const wide = layoutEvents(piece.events, { meter: FOUR, keySignature: 0, widthPx: 900 })
    const notes = wide.lines.flatMap((l) => l.notes)
    expect(notes.map((n) => n.index)).toEqual([0, 1, 2, 2, 3, 4, 5, 5])
    const ties = wide.lines.flatMap((l) => l.ties)
    expect(ties).toHaveLength(2)
    expect(ties[0]!.x1).toBeGreaterThan(notes[2]!.x)
    expect(ties[0]!.x2).toBeLessThan(notes[3]!.x)
    // One bar per line: the G4 tie leaves the first line and enters the second.
    const narrow = layoutEvents(piece.events, {
      meter: FOUR,
      keySignature: 0,
      widthPx: 200,
      minScale: 1,
    })
    expect(narrow.lines.length).toBeGreaterThan(1)
    expect(narrow.lines[0]!.ties).toHaveLength(1)
    expect(narrow.lines[0]!.ties[0]!.x2).toBeGreaterThan(narrow.lines[0]!.notes[2]!.x)
    expect(narrow.lines[1]!.ties.length).toBeGreaterThanOrEqual(1)
  })

  it('needs the same pitch next, and no tie on a rest', () => {
    expect(parsePiece('C4~ D4 E4:2', FOUR).errors[0]!.message).toContain('cùng cao độ')
    expect(parsePiece('C4 -~ E4:2', FOUR).errors[0]!.message).toContain('dấu lặng không nối')
    expect(parsePiece('C4 D4 E4:2~', FOUR).errors[0]!.token).toBe('E4:2~')
  })
})
