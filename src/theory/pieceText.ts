import type { ScoreEvent } from './notation'
import { noteToMidi, type Letter, type SpelledNote } from './notes'
import type { RunNote } from './scales'
import type { Meter } from './scales'

/**
 * Pieces typed by the player (FR-SC-12). A piece is plain text, one token per note or rest:
 *
 *   C4 E4 G4:2 | E4 G4 C5:2 | Sol4:2. -:4 | A5:8 G5:8 F5 E5 D5 |
 *
 * - A note is a letter (C…B) or a solfège name (Do Re Mi Fa Sol La Si, accents optional), an
 *   optional accidental (# or b, ♯ ♭, ## bb or x), and an octave: C4 is middle C. The note
 *   is the sounding pitch: the key signature only changes how it is written.
 * - A rest is "-" (or "r", "nghỉ").
 * - ":" and a length follow: 1 whole, 2 half, 4 quarter (the default), 8 eighth, with "." for
 *   dotted (2. and 4.).
 * - "~" after a note ties it to the next note, which must have the same pitch: the two are
 *   played and scored as one note (a note held across a barline, or a length like 2..).
 * - "|" marks a barline. It is optional; when given, the bar before it must be complete.
 * Commas and line breaks separate tokens like spaces.
 */

export interface PieceEvent extends ScoreEvent {
  note: RunNote | null
}

export interface PieceError {
  /** The token as typed, or '' for errors about the whole piece. */
  token: string
  /** 1-based position of the token. */
  position: number
  /** Vietnamese message for the UI. */
  message: string
}

export interface ParsedPiece {
  events: PieceEvent[]
  errors: PieceError[]
}

/** Lowest and highest notes accepted: the violin's G3 to E7. */
export const PIECE_LOWEST = 55
export const PIECE_HIGHEST = 100

const SOLFEGE: Readonly<Record<string, Letter>> = {
  do: 'C',
  re: 'D',
  mi: 'E',
  fa: 'F',
  sol: 'G',
  son: 'G',
  la: 'A',
  si: 'B',
}

const ACCIDENTALS: Readonly<Record<string, number>> = {
  '': 0,
  '#': 1,
  '♯': 1,
  '##': 2,
  '♯♯': 2,
  x: 2,
  b: -1,
  '♭': -1,
  bb: -2,
  '♭♭': -2,
}

const LENGTHS: Readonly<Record<string, number>> = {
  '1': 4,
  '2': 2,
  '2.': 3,
  '4': 1,
  '4.': 1.5,
  '8': 0.5,
}

const NOTE = /^(do|re|mi|fa|sol|son|la|si|[a-g])(##|bb|#|b|♯♯|♭♭|♯|♭|x)?(\d)(?::(\S*))?$/u
const REST = /^(-|r|nghi)(?::(\S*))?$/u

/** Lower case without Vietnamese accents: "Đô" → "do", "Sol♯4" → "sol♯4". */
function normalize(token: string): string {
  return token.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function lengthOf(text: string | undefined): number | null {
  if (text === undefined) return 1
  return LENGTHS[text] ?? null
}

/** Length of a written value the format does not take (:16, :2..), to keep counting the bar. */
function writtenLength(text: string | undefined): number | null {
  const m = /^(1|2|4|8|16|32|64)(\.{0,2})$/.exec(text ?? '')
  if (!m) return null
  const dots = m[2]!.length
  return (4 / Number(m[1])) * (dots === 2 ? 1.75 : dots === 1 ? 1.5 : 1)
}

export function parsePiece(text: string, meter: Meter): ParsedPiece {
  const tokens = text
    .replace(/\|/g, ' | ')
    .split(/[\s,]+/)
    .filter((t) => t.length > 0)
  const events: PieceEvent[] = []
  /** Token and position of each event, for errors found after reading them all. */
  const sources: { token: string; position: number }[] = []
  const errors: PieceError[] = []
  const bar = meter.beats
  let beat = 0

  tokens.forEach((token, i) => {
    const position = i + 1
    const fail = (message: string) => errors.push({ token, position, message })
    if (token === '|') {
      const into = beatInBar(beat, bar)
      if (into > 1e-9) {
        fail(`Ô nhịp ${Math.floor(beat / bar) + 1} mới có ${formatBeats(into)}/${bar} phách.`)
      }
      return
    }
    // A trailing ~ ties the note to the next one.
    const tied = token.endsWith('~')
    const t = normalize(tied ? token.slice(0, -1) : token)
    const note = NOTE.exec(t)
    const rest = note ? null : REST.exec(t)
    if (!note && !rest) {
      fail(`Không hiểu “${token}”. Viết như C4, F#5, Sib4, G4:2 hoặc -:4 (dấu lặng).`)
      return
    }
    const beats = lengthOf(note ? note[4] : rest![2])
    if (beats === null) {
      fail(`“${token}”: trường độ chỉ có :1 :2 :2. :4 :4. :8.`)
      beat += writtenLength(note ? note[4] : rest![2]) ?? 0
      return
    }
    let spelled: RunNote | null = null
    if (note) {
      const [, name = '', accidental = '', octave = ''] = note
      const letter = SOLFEGE[name] ?? (name.toUpperCase() as Letter)
      const n: SpelledNote = {
        letter,
        accidental: ACCIDENTALS[accidental] ?? 0,
        octave: Number(octave),
      }
      const midi = noteToMidi(n)
      if (midi < PIECE_LOWEST || midi > PIECE_HIGHEST) {
        fail(`“${token}” nằm ngoài tầm violin (G3 đến E7).`)
        return
      }
      spelled = { ...n, midi }
    }
    if (beatInBar(beat, bar) + beats > bar + 1e-9) {
      fail(
        `“${token}” vượt qua vạch nhịp: ô nhịp chỉ có ${bar} phách. Tách thành hai nốt nối bằng ~.`,
      )
      beat += beats
      return
    }
    if (tied && !spelled) {
      fail(`“${token}”: dấu lặng không nối được.`)
      return
    }
    events.push({ note: spelled, beats, ...(tied ? { tie: true } : {}) })
    sources.push({ token, position })
    beat += beats
  })

  // A tie must reach a note of the same pitch.
  events.forEach((e, i) => {
    if (!e.tie) return
    const next = events[i + 1]
    if (!next?.note || next.note.midi !== e.note!.midi) {
      errors.push({
        ...sources[i]!,
        message: `“${sources[i]!.token}”: dấu nối ~ phải nối sang nốt ngay sau, cùng cao độ.`,
      })
    }
  })
  errors.sort((a, b) => a.position - b.position)

  if (errors.length === 0 && !events.some((e) => e.note)) {
    errors.push({ token: '', position: 0, message: 'Chưa có nốt nào.' })
  }
  return { events, errors }
}

/** Beats already played in the current bar (0 on a barline). */
function beatInBar(beat: number, bar: number): number {
  return beat - Math.floor(beat / bar + 1e-9) * bar
}

function formatBeats(beats: number): string {
  return beats.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
}

/** The notes to play, in order: tied notes count once, as their first note. */
export function pieceNotes(events: readonly PieceEvent[]): RunNote[] {
  return events.flatMap((e, i) => (e.note && !events[i - 1]?.tie ? [e.note] : []))
}

/** Notes and rests for the timeline: each chain of tied notes is one note, as long as all. */
export function pieceTimelineEvents(
  events: readonly PieceEvent[],
): { beats: number; rest: boolean }[] {
  const out: { beats: number; rest: boolean }[] = []
  events.forEach((e, i) => {
    if (events[i - 1]?.tie && e.note) out[out.length - 1]!.beats += e.beats
    else out.push({ beats: e.beats, rest: e.note === null })
  })
  return out
}

/** 2 when the piece has eighths: the tempo limit then follows the 0.25 s floor per eighth. */
export function pieceNotesPerBeat(events: readonly { beats: number }[]): 1 | 2 {
  return events.some((e) => e.beats < 1) ? 2 : 1
}
