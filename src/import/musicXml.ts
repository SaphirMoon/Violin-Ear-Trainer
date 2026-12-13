import { child, childText, childrenNamed, parseXml, XmlError, type XmlElement } from './xml'
import { isZip, readZipEntry, zipEntries, ZipError } from './zip'

/**
 * MusicXML import for "Bài riêng" (FR-SC-13): one part (the violin's, if named), one voice,
 * turned into the typed piece format of FR-SC-12 so it can be checked and edited before saving.
 * What that format cannot hold is simplified and reported as a warning in Vietnamese; note
 * lengths it cannot write are kept as tokens the piece parser flags (e.g. ":16").
 */
export interface ImportedPiece {
  title: string
  text: string
  keySignature: number
  beats: 2 | 3 | 4
  /** Quarter notes per minute from the file's first tempo mark, if it has one. */
  bpm?: number
  warnings: string[]
}

/** A file the import cannot read at all; the message is for the UI. */
export class ScoreImportError extends Error {}

interface Event {
  /** Token without its length, e.g. "F#5"; null for a rest. */
  pitch: string | null
  midi: number
  beats: number
  /** Length token from <type> and dots, for lengths the piece format has no name for. */
  typeToken: string
  tieStart: boolean
  tieStop: boolean
  /** Written tied to the next note (set once all bars are read). */
  tieOut?: boolean
}

const STEP_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

const ALTER_TOKENS: Readonly<Record<string, string>> = {
  '-2': 'bb',
  '-1': 'b',
  '0': '',
  '1': '#',
  '2': '##',
}

/** Lengths the piece format writes, by beats. */
const LENGTH_TOKENS: readonly [number, string][] = [
  [4, ':1'],
  [3, ':2.'],
  [2, ':2'],
  [1.5, ':4.'],
  [1, ''],
  [0.5, ':8'],
]

const TYPE_NUMBERS: Readonly<Record<string, number>> = {
  breve: 0.5,
  whole: 1,
  half: 2,
  quarter: 4,
  eighth: 8,
  '16th': 16,
  '32nd': 32,
  '64th': 64,
}

const lengthToken = (beats: number) => LENGTH_TOKENS.find(([b]) => Math.abs(b - beats) < 1e-6)?.[1]

/**
 * Writable lengths adding up to `beats`, longest first, or null when they cannot (a sixteenth
 * is left over). Inside one bar they never cross a barline.
 */
function lengthParts(beats: number): string[] | null {
  const out: string[] = []
  let left = beats
  for (const [b, token] of LENGTH_TOKENS) {
    while (left >= b - 1e-6) {
      out.push(token)
      left -= b
    }
  }
  return Math.abs(left) < 1e-6 ? out : null
}

/** Rests filling `beats`; a quarter rest is written ":4" to read clearly. */
function restTokens(beats: number): string[] {
  return (lengthParts(beats) ?? []).map((t) => `-${t || ':4'}`)
}

export const VIOLIN = /viol(in|ino|on)|vln|vl\.|vn\.|fiddle/i

export function musicXmlToPiece(xml: string, fileName = ''): ImportedPiece {
  let root: XmlElement
  try {
    root = parseXml(xml)
  } catch (e) {
    if (e instanceof XmlError) throw new ScoreImportError('File không phải XML hợp lệ.')
    throw e
  }
  if (root.name === 'score-timewise') {
    throw new ScoreImportError(
      'File MusicXML dạng “timewise” chưa hỗ trợ. Hãy xuất lại dạng thường.',
    )
  }
  if (root.name !== 'score-partwise') {
    throw new ScoreImportError('File này không phải bản nhạc MusicXML.')
  }
  const warnings: string[] = []

  const title =
    childText(child(root, 'work'), 'work-title') ||
    childText(root, 'movement-title') ||
    fileName.replace(/\.(musicxml|mxl|xml)$/i, '') ||
    'Bài nhập từ MusicXML'

  // The part: the one named like a violin, else the first.
  const scoreParts = childrenNamed(child(root, 'part-list'), 'score-part')
  const parts = childrenNamed(root, 'part')
  if (parts.length === 0) throw new ScoreImportError('File không có bè nào.')
  const named = scoreParts.find((p) => VIOLIN.test(childText(p, 'part-name') ?? ''))
  const part = (named && parts.find((p) => p.attrs.id === named.attrs.id)) ?? parts[0]!
  if (parts.length > 1) {
    const name =
      childText(
        scoreParts.find((p) => p.attrs.id === part.attrs.id),
        'part-name',
      ) || 'đầu tiên'
    warnings.push(`File có ${parts.length} bè; app lấy bè “${name}”.`)
  }

  let divisions = 1
  let fifths: number | null = null
  let time: { beats: number; type: number } | null = null
  let keyChanged = false
  let timeChanged = false
  // The voice to keep: the one of the first played note on the top staff.
  let voice: string | null = null
  for (const measure of childrenNamed(part, 'measure')) {
    const first = childrenNamed(measure, 'note').find(
      (n) => child(n, 'pitch') && !child(n, 'grace') && (childText(n, 'staff') ?? '1') === '1',
    )
    if (first) {
      voice = childText(first, 'voice') ?? '1'
      break
    }
  }
  let otherVoices = false
  let graces = 0
  let chords = 0
  let tuplets = 0
  let microtones = 0
  let droppedTies = 0
  let longSplit = 0
  let odd = 0
  let padded = 0
  let repeats = false
  let tempo: number | undefined

  const measures: Event[][] = []
  const pickups: boolean[] = []

  for (const measure of childrenNamed(part, 'measure')) {
    const events: Event[] = []
    for (const el of measure.children) {
      if (el.name === 'attributes') {
        const d = Number(childText(el, 'divisions'))
        if (d > 0) divisions = d
        const f = childText(child(el, 'key'), 'fifths')
        if (f !== undefined) {
          if (fifths === null) fifths = Math.max(-7, Math.min(7, Math.round(Number(f) || 0)))
          else if (Number(f) !== fifths) keyChanged = true
        }
        const t = child(el, 'time')
        if (t && childText(t, 'beats') !== undefined) {
          const next = {
            beats: Number(childText(t, 'beats')),
            type: Number(childText(t, 'beat-type')),
          }
          if (time === null) time = next
          else if (next.beats !== time.beats || next.type !== time.type) timeChanged = true
        }
        continue
      }
      if (el.name === 'direction' || el.name === 'sound') {
        tempo ??= tempoOf(el)
        continue
      }
      if (el.name === 'barline') {
        if (child(el, 'repeat')) repeats = true
        continue
      }
      if (el.name !== 'note') continue
      if (child(el, 'grace')) {
        graces++
        continue
      }
      if (child(el, 'cue')) continue
      const v = childText(el, 'voice') ?? '1'
      const staff = childText(el, 'staff') ?? '1'
      if (staff !== '1' || (voice !== null && v !== voice)) {
        // Only notes count: exports often fill the other voices with rests.
        if (child(el, 'pitch')) otherVoices = true
        continue
      }
      const pitch = child(el, 'pitch')
      let token: string | null = null
      let midi = -1
      if (pitch) {
        const step = (childText(pitch, 'step') ?? 'C').toUpperCase()
        const rawAlter = Number(childText(pitch, 'alter') ?? 0) || 0
        const alter = Math.max(-2, Math.min(2, Math.round(rawAlter)))
        if (alter !== rawAlter) microtones++
        const octave = Number(childText(pitch, 'octave') ?? 4)
        token = `${step}${ALTER_TOKENS[String(alter)]}${octave}`
        midi = (octave + 1) * 12 + (STEP_SEMITONES[step] ?? 0) + alter
      } else if (child(el, 'unpitched')) {
        continue
      }
      if (child(el, 'chord')) {
        // A double stop: keep its highest note.
        chords++
        const last = events[events.length - 1]
        if (last && token && midi > last.midi) {
          last.pitch = token
          last.midi = midi
        }
        continue
      }
      if (child(el, 'time-modification')) tuplets++
      const ties = [
        ...childrenNamed(el, 'tie'),
        ...childrenNamed(child(el, 'notations'), 'tied'),
      ].map((t) => t.attrs.type)
      const type = childText(el, 'type')
      const dots = childrenNamed(el, 'dot').length
      const typeNumber = type ? TYPE_NUMBERS[type] : undefined
      events.push({
        pitch: token,
        midi,
        beats: Number(childText(el, 'duration') ?? 0) / divisions,
        typeToken: typeNumber ? `:${typeNumber}${'.'.repeat(dots)}` : ':?',
        tieStart: ties.includes('start'),
        tieStop: ties.includes('stop'),
      })
    }
    measures.push(events)
    pickups.push(measure.attrs.implicit === 'yes')
  }

  // Meter: x/4 with 2, 3 or 4 beats; other meters of the same bar length are rewritten.
  let beats: 2 | 3 | 4 = 4
  if (time === null) {
    warnings.push('File không ghi nhịp; app dùng nhịp 4/4.')
  } else {
    const quarters = (time.beats * 4) / time.type
    if (quarters !== 2 && quarters !== 3 && quarters !== 4) {
      throw new ScoreImportError(
        `Nhịp ${time.beats}/${time.type} chưa hỗ trợ: app chỉ có nhịp 2/4, 3/4 và 4/4.`,
      )
    }
    beats = quarters
    if (time.type !== 4) {
      warnings.push(
        `Nhịp ${time.beats}/${time.type} được viết lại thành ${beats}/4 (cùng độ dài ô nhịp).`,
      )
    }
  }
  if (timeChanged) warnings.push('Bài có đổi nhịp giữa chừng; app giữ nhịp đầu tiên.')
  if (keyChanged) warnings.push('Bài có đổi hoá biểu giữa chừng; app giữ hoá biểu đầu tiên.')

  // Tied notes inside a bar become one note when the format can write their sum.
  for (const events of measures) {
    for (let i = events.length - 1; i > 0; i--) {
      const a = events[i - 1]!
      const b = events[i]!
      if (!(a.tieStart && b.tieStop && a.pitch && a.pitch === b.pitch)) continue
      const sum = a.beats + b.beats
      if (lengthToken(sum) === undefined) continue
      a.beats = sum
      a.tieStart = b.tieStart
      events.splice(i, 1)
    }
  }
  // Other ties, across barlines or of unwritable sums, are written with ~.
  const all = measures.flat()
  all.forEach((e, i) => {
    if (!e.tieStart || !e.pitch) return
    const next = all[i + 1]
    if (next?.tieStop && next.pitch === e.pitch) e.tieOut = true
    else droppedTies++
  })

  const notes = measures.reduce((n, events) => n + events.filter((e) => e.pitch).length, 0)
  if (notes === 0) throw new ScoreImportError('Không tìm thấy nốt nào trong bè này.')

  const lines: string[] = []
  let line: string[] = []
  measures.forEach((events, m) => {
    const sum = events.reduce((s, e) => s + e.beats, 0)
    const tokens = events.flatMap((e) => {
      const tie = e.tieOut ? '~' : ''
      const length = lengthToken(e.beats)
      if (length !== undefined)
        return [e.pitch ? `${e.pitch}${length}${tie}` : `-${length || ':4'}`]
      // A length with no name of its own (2.., 4 + 8 …): tied notes, or rests side by side.
      const parts = lengthParts(e.beats)
      if (parts) {
        longSplit++
        if (!e.pitch) return parts.map((t) => `-${t || ':4'}`)
        return parts.map((t, k) => `${e.pitch}${t}${k < parts.length - 1 ? '~' : tie}`)
      }
      odd++
      return [`${e.pitch ?? '-'}${e.typeToken}${tie}`]
    })
    const short = sum < beats - 1e-6
    if (short && m === 0 && (pickups[0] || measures.length > 1)) {
      // An upbeat: rests before it so the bars line up.
      tokens.unshift(...restTokens(beats - sum))
    } else if (short && m < measures.length - 1 && sum > 0) {
      tokens.push(...restTokens(beats - sum))
      padded++
    }
    if (tokens.length === 0) return
    line.push(tokens.join(' '))
    if (line.length === 4) {
      lines.push(line.join(' | '))
      line = []
    }
  })
  if (line.length) lines.push(line.join(' | '))

  if (otherVoices)
    warnings.push('Bài có nhiều bè hoặc nhiều giọng trên một khuông; app chỉ lấy giọng đầu.')
  if (chords) warnings.push(`${chords} chỗ bấm kép hoặc hợp âm: app chỉ giữ nốt cao nhất.`)
  if (graces) warnings.push(`Bỏ qua ${graces} nốt hoa mỹ (nốt láy).`)
  if (droppedTies) {
    warnings.push(`Bỏ ${droppedTies} dấu nối không nối tới nốt cùng cao độ ngay sau.`)
  }
  if (longSplit) {
    warnings.push(
      `${longSplit} nốt hoặc dấu lặng có trường độ như trắng hai chấm được viết thành các nốt nối nhau (~) hoặc nhiều dấu lặng.`,
    )
  }
  if (tuplets) warnings.push(`${tuplets} nốt thuộc chùm ba hoặc liên ba, app chưa hỗ trợ.`)
  if (odd) {
    warnings.push(
      `${odd} nốt có trường độ app chưa viết được (như móc kép :16). Sửa trong ô Nốt trước khi lưu.`,
    )
  }
  if (padded) warnings.push(`${padded} ô nhịp thiếu phách được thêm dấu lặng cho đủ.`)
  if (microtones) warnings.push(`${microtones} nốt vi cung được làm tròn về nửa cung gần nhất.`)
  if (repeats) warnings.push('Dấu nhắc lại bị bỏ qua: bài chỉ kéo một lần.')

  return {
    title: title.slice(0, 80),
    text: lines.join(' |\n'),
    keySignature: fifths ?? 0,
    ...(tempo !== undefined ? { bpm: tempo } : {}),
    beats,
    warnings,
  }
}

/** Quarter notes in one metronome beat unit. */
const BEAT_UNITS: Readonly<Record<string, number>> = { whole: 4, half: 2, quarter: 1, eighth: 0.5 }

/** Tempo of a <direction> or <sound> in quarters per minute: the sound's, else a metronome mark. */
function tempoOf(el: XmlElement): number | undefined {
  const sound = el.name === 'sound' ? el : child(el, 'sound')
  const fromSound = Number(sound?.attrs.tempo)
  if (fromSound > 0) return Math.round(fromSound)
  for (const type of childrenNamed(el, 'direction-type')) {
    const metronome = child(type, 'metronome')
    const perMinute = Number(childText(metronome, 'per-minute'))
    const unit = BEAT_UNITS[childText(metronome, 'beat-unit') ?? '']
    if (unit && perMinute > 0) {
      return Math.round(perMinute * unit * (child(metronome, 'beat-unit-dot') ? 1.5 : 1))
    }
  }
  return undefined
}

function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  return new TextDecoder().decode(bytes)
}

/** The MusicXML text of a .musicxml / .xml file, or of the score inside an .mxl archive. */
export async function scoreText(bytes: Uint8Array): Promise<string> {
  if (!isZip(bytes)) return decodeText(bytes)
  try {
    const entries = zipEntries(bytes)
    const container = entries.find((e) => e.name === 'META-INF/container.xml')
    let path: string | undefined
    if (container) {
      const xml = parseXml(decodeText(await readZipEntry(bytes, container)))
      path = child(child(xml, 'rootfiles'), 'rootfile')?.attrs['full-path']
    }
    const entry =
      entries.find((e) => e.name === path) ??
      entries.find((e) => !e.name.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(e.name))
    if (!entry) throw new ScoreImportError('File .mxl không chứa bản nhạc.')
    return decodeText(await readZipEntry(bytes, entry))
  } catch (e) {
    if (e instanceof ZipError || e instanceof XmlError) {
      throw new ScoreImportError('Không mở được file .mxl.')
    }
    throw e
  }
}

/** Reads a MusicXML or .mxl file into a piece to check before saving. */
export async function importScoreFile(name: string, bytes: Uint8Array): Promise<ImportedPiece> {
  return musicXmlToPiece(await scoreText(bytes), name)
}
