import { describe, expect, it } from 'vitest'
import {
  SP,
  accidentalMarks,
  barOfIndex,
  finalNoteBeats,
  layoutScore,
  ledgerSteps,
  noteValueOf,
  staffStep,
  stemUp,
  stepY,
} from './notation'
import { parseNote } from './notes'
import { SCALE_CATALOGUE, TONIC_ORDER, getRun, type ScalePatternId, type TonicId } from './scales'

/** Accidental signs written for a run, as "index:mark" for the notes that have one. */
function marksOf(tonic: TonicId, pattern: ScalePatternId, notesPerBeat: 1 | 2 = 1): string[] {
  const run = getRun(tonic, pattern)
  return accidentalMarks(run.notes, run.keySignature, (i) =>
    barOfIndex(i, run.meter, notesPerBeat),
  ).flatMap((m, i) => (m ? [`${i}:${m}`] : []))
}

describe('staff positions', () => {
  it('counts steps from the bottom line E4', () => {
    expect(staffStep(parseNote('E4'))).toBe(0)
    expect(staffStep(parseNote('F5'))).toBe(8)
    expect(staffStep(parseNote('B4'))).toBe(4)
    expect(staffStep(parseNote('G3'))).toBe(-5)
    expect(staffStep(parseNote('B5'))).toBe(11)
    expect(staffStep(parseNote('F#4'))).toBe(1)
    expect(staffStep(parseNote('Bb3'))).toBe(-3)
  })

  it('adds ledger lines outside the staff', () => {
    expect(ledgerSteps(-5)).toEqual([-2, -4])
    expect(ledgerSteps(-4)).toEqual([-2, -4])
    expect(ledgerSteps(-2)).toEqual([-2])
    expect(ledgerSteps(-1)).toEqual([])
    expect(ledgerSteps(4)).toEqual([])
    expect(ledgerSteps(9)).toEqual([])
    expect(ledgerSteps(10)).toEqual([10])
    expect(ledgerSteps(11)).toEqual([10])
  })

  it('turns stems down from the middle line', () => {
    expect(stemUp(3)).toBe(true)
    expect(stemUp(4)).toBe(false)
    expect(stemUp(-5)).toBe(true)
  })

  it('maps steps to y with half a staff space per step', () => {
    expect(stepY(0) - stepY(8)).toBe(4 * SP)
    expect(stepY(3) - stepY(4)).toBe(SP / 2)
  })
})

describe('accidentals (FR-SC-02)', () => {
  it('writes nothing for runs that follow their key signature', () => {
    expect(marksOf('G', 'major')).toEqual([])
    expect(marksOf('A', 'major')).toEqual([])
    expect(marksOf('G', 'naturalMinor')).toEqual([])
    expect(marksOf('A', 'naturalMinor')).toEqual([])
    expect(marksOf('G', 'minorArpeggio')).toEqual([])
    expect(marksOf('A', 'majorArpeggio')).toEqual([])
  })

  it('marks the raised seventh of the harmonic minor once per bar and octave', () => {
    // G minor: F♯4 (6, bar 1), F♯5 (13, bar 3), F♯5 again in bar 3 (15) needs none,
    // F♯4 on the way down (22, bar 5).
    expect(marksOf('G', 'harmonicMinor')).toEqual(['6:sharp', '13:sharp', '22:sharp'])
    expect(marksOf('A', 'harmonicMinor')).toEqual(['6:sharp', '13:sharp', '22:sharp'])
  })

  it('shows naturals on the way down in the melodic minor', () => {
    // A minor up: F♯4 G♯4 … F♯5 G♯5; down: G♮5 (same bar), F♮5, then G♮4 F♮4.
    expect(marksOf('A', 'melodicMinor')).toEqual([
      '5:sharp',
      '6:sharp',
      '12:sharp',
      '13:sharp',
      '15:natural',
      '16:natural',
      '22:natural',
      '23:natural',
    ])
    // G minor (B♭ E♭): up E♮ F♯, down F♮ E♭.
    expect(marksOf('G', 'melodicMinor')).toEqual([
      '5:natural',
      '6:sharp',
      '12:natural',
      '13:sharp',
      '15:natural',
      '16:flat',
      '22:natural',
      '23:flat',
    ])
  })

  it('spells the diminished seventh with accidentals in every bar', () => {
    // G B♭ C♯ E | G B♭ C♯ E | G E C♯ B♭ | G E C♯ B♭ | G (key of G minor)
    expect(marksOf('G', 'dim7Arpeggio')).toEqual([
      '2:sharp',
      '3:natural',
      '6:sharp',
      '7:natural',
      '9:natural',
      '10:sharp',
      '13:natural',
      '14:sharp',
    ])
  })

  it('follows a changed key signature (minor arpeggio written in G major)', () => {
    const run = getRun('G', 'minorArpeggio')
    const marks = accidentalMarks(run.notes, 1, (i) => barOfIndex(i, run.meter, 1))
    // B♭3 B♭4 in bar 1 and 2, B♭4 B♭3 in bars 3 and 4.
    expect(marks.flatMap((m, i) => (m ? [`${i}:${m}`] : []))).toEqual([
      '1:flat',
      '4:flat',
      '8:flat',
      '11:flat',
    ])
  })
})

describe('rhythm of the written run (FR-SC-07)', () => {
  it('holds the last note to the end of its bar', () => {
    expect(finalNoteBeats(29, { beats: 4 }, 1)).toBe(4)
    expect(finalNoteBeats(29, { beats: 4 }, 2)).toBe(2)
    expect(finalNoteBeats(13, { beats: 3 }, 1)).toBe(3)
    expect(finalNoteBeats(13, { beats: 3 }, 2)).toBe(3)
    expect(finalNoteBeats(17, { beats: 4 }, 2)).toBe(4)
    // Lands on an off-beat: keeps its own length.
    expect(finalNoteBeats(28, { beats: 4 }, 2)).toBe(0.5)
    expect(finalNoteBeats(30, { beats: 4 }, 2)).toBe(1.5)
  })

  it('names note values', () => {
    expect(noteValueOf(1)).toBe('quarter')
    expect(noteValueOf(0.5)).toBe('eighth')
    expect(noteValueOf(3)).toBe('dottedHalf')
    expect(noteValueOf(2.5)).toBeNull()
  })

  it('writes a drawable final note for every run and tempo grid', () => {
    for (const t of TONIC_ORDER) {
      for (const { pattern } of SCALE_CATALOGUE[t]) {
        const run = getRun(t, pattern)
        for (const npb of [1, 2] as const) {
          const beats = finalNoteBeats(run.notes.length, run.meter, npb)
          expect(beats).toBeGreaterThanOrEqual(2)
          expect(noteValueOf(beats)).not.toBeNull()
        }
      }
    }
  })
})

describe('layoutScore (FR-SC-03)', () => {
  const layout = (tonic: TonicId, pattern: ScalePatternId, widthPx: number, npb: 1 | 2 = 1) => {
    const run = getRun(tonic, pattern)
    return layoutScore(run.notes, {
      meter: run.meter,
      notesPerBeat: npb,
      keySignature: run.keySignature,
      widthPx,
    })
  }

  it('fits a scale on one line on a wide screen and two lines on a phone', () => {
    const wide = layout('G', 'major', 760)
    expect(wide.lines).toHaveLength(1)
    const phone = layout('G', 'major', 330)
    expect(phone.lines).toHaveLength(2)
    // Up on the first line, down on the second: the bars split 4 + 4.
    expect(phone.lines[0]!.notes.map((n) => n.index)).toEqual([...Array(16).keys()])
    expect(phone.lines[1]!.notes[0]!.index).toBe(16)
    expect(phone.lines.every((l) => l.notes.length > 0)).toBe(true)
  })

  it('places notes left to right inside the line width and draws every note once', () => {
    const l = layout('A', 'melodicMinor', 330)
    const all = l.lines.flatMap((line) => line.notes)
    expect(all.map((n) => n.index)).toEqual([...Array(29).keys()])
    for (const line of l.lines) {
      const xs = line.notes.map((n) => n.x)
      expect(xs).toEqual([...xs].sort((a, b) => a - b))
      expect(Math.max(...xs)).toBeLessThan(l.width)
      const bars = line.barlines.map((b) => b.x)
      expect(Math.max(...bars)).toBeLessThanOrEqual(l.width)
    }
  })

  it('does not blow notes up on wide screens', () => {
    const l = layout('G', 'majorArpeggio', 1200)
    expect(1200 / l.width).toBeLessThanOrEqual(1.25 + 1e-9)
  })

  it('draws the key signature on every line and the time signature on the first only', () => {
    const l = layout('A', 'major', 330)
    for (const line of l.lines) {
      expect(line.keySignature.map((k) => k.mark)).toEqual(['sharp', 'sharp', 'sharp'])
    }
    expect(l.lines[0]!.timeX).not.toBeNull()
    expect(l.lines[1]!.timeX).toBeNull()
    const gm = layout('G', 'naturalMinor', 760)
    expect(gm.lines[0]!.keySignature.map((k) => k.mark)).toEqual(['flat', 'flat'])
    // B♭ on the middle line, E♭ in the top space.
    expect(gm.lines[0]!.keySignature.map((k) => k.y)).toEqual([stepY(4), stepY(7)])
  })

  it('adds barlines, ledger lines, stems and the final whole note', () => {
    const l = layout('G', 'major', 760)
    const line = l.lines[0]!
    expect(line.barlines).toHaveLength(8)
    expect(line.barlines.at(-1)!.final).toBe(true)
    const g3 = line.notes[0]!
    expect(g3.ledgers).toHaveLength(2)
    expect(g3.stemUp).toBe(true)
    // Stem from G3 reaches the middle line.
    expect(g3.stem!.y2).toBeCloseTo(stepY(4))
    const top = line.notes[14]!
    expect(top.stemUp).toBe(false)
    const last = line.notes.at(-1)!
    expect(last.value).toBe('whole')
    expect(last.stem).toBeNull()
    expect(line.notes[3]!.value).toBe('quarter')
    expect(line.beams).toEqual([])
  })

  it('beams eighths in pairs with one direction per beam', () => {
    const l = layout('G', 'major', 760, 2)
    const line = l.lines[0]!
    expect(line.barlines).toHaveLength(4)
    // 28 eighths in 14 pairs, then a half note.
    expect(line.beams).toHaveLength(14)
    expect(line.notes.at(-1)!.value).toBe('half')
    for (let i = 0; i < 28; i += 2) {
      const a = line.notes[i]!
      const b = line.notes[i + 1]!
      expect(a.stemUp).toBe(b.stemUp)
      expect(a.flag || b.flag).toBe(false)
    }
    for (const beam of line.beams) {
      expect(Math.abs(beam.y2 - beam.y1)).toBeLessThanOrEqual(SP + 1e-9)
    }
    // Stems meet the beam and are never shorter than 3 staff spaces.
    for (const n of line.notes.slice(0, 28)) {
      expect(Math.abs(n.stem!.y2 - n.stem!.y1)).toBeGreaterThanOrEqual(3 * SP - 1e-9)
    }
  })

  it('flags an eighth that has no partner and writes accidentals', () => {
    const notes = getRun('A', 'harmonicMinor').notes.slice(0, 7)
    const l = layoutScore(notes.slice(0, 6), {
      meter: { beats: 4 },
      notesPerBeat: 2,
      keySignature: 0,
      widthPx: 600,
    })
    const line = l.lines[0]!
    // Six eighths: the last is held as a dotted quarter, leaving the fifth alone in its beat.
    expect(line.notes.at(-1)!.value).toBe('dottedQuarter')
    expect(line.notes[4]!.flag).toBe(true)
    expect(line.beams).toHaveLength(2)
    const seven = layoutScore(notes, {
      meter: { beats: 4 },
      notesPerBeat: 2,
      keySignature: 0,
      widthPx: 600,
    })
    expect(seven.lines[0]!.notes.at(-1)!.accidental).toBe('sharp')
  })
})
