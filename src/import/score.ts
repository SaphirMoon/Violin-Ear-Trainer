import { ScoreImportError, VIOLIN } from './musicXml'
import { child, childText, childrenNamed, parseXml, XmlError, type XmlElement } from './xml'

/**
 * A whole MusicXML score for listening (FR-LS-01): every part and staff, chords, voices, ties,
 * repeats with first and second endings, tempo marks and dynamics. Times are in quarter notes
 * from the start, in playing order (repeats unfolded).
 */
export interface ScorePart {
  name: string
  /** Staves of the part: 2 for a piano (right hand, left hand). */
  staves: number
  /** Played with the app's violin sound instead of the piano. */
  violin: boolean
}

/** A part's staff, the unit that can be muted: "piano, left hand". */
export interface ScoreTrack {
  part: number
  staff: number
  /** Vietnamese label for the UI. */
  label: string
}

export interface ScoreNote {
  track: number
  midi: number
  /** Start and length in quarter notes. */
  start: number
  duration: number
  /** 0–1 loudness from the dynamics in force. */
  velocity: number
}

export interface ScoreMeasure {
  /** Number as printed in the score (repeated bars appear again). */
  number: string
  start: number
  duration: number
}

export interface ScoreTempo {
  /** Quarter-note position where the tempo starts. */
  at: number
  /** Quarter notes per minute. */
  bpm: number
}

export interface Score {
  title: string
  parts: ScorePart[]
  tracks: ScoreTrack[]
  /** Sorted by start. */
  notes: ScoreNote[]
  measures: ScoreMeasure[]
  /** Sorted by position; the first is at 0. */
  tempos: ScoreTempo[]
  /** The file has its own tempo marks (else 100 BPM is assumed). */
  tempoFromFile: boolean
  /** End of the last bar, in quarters. */
  length: number
  warnings: string[]
}

export const DEFAULT_SCORE_BPM = 100

const STEP_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** Loudness of the dynamic marks, as a share of full velocity. */
const DYNAMICS: Readonly<Record<string, number>> = {
  pppp: 0.18,
  ppp: 0.24,
  pp: 0.32,
  p: 0.42,
  mp: 0.53,
  mf: 0.64,
  f: 0.76,
  ff: 0.86,
  fff: 0.94,
  ffff: 1,
  sf: 0.86,
  sfz: 0.86,
  fz: 0.86,
  rf: 0.8,
  rfz: 0.8,
  fp: 0.42,
}
const DEFAULT_VELOCITY = 0.64

/** One note or event inside a written bar, before repeats are unfolded. */
interface RawNote {
  part: number
  staff: number
  midi: number
  at: number
  duration: number
  tieStart: boolean
  tieStop: boolean
}

interface RawEvent {
  part: number
  at: number
  kind: 'tempo' | 'velocity'
  value: number
}

interface WrittenBar {
  number: string
  duration: number
  notes: RawNote[]
  events: RawEvent[]
  forward: boolean
  /** Times to play the section ending here (2 for a plain repeat); 0 when none. */
  backward: number
  /** Passes on which this bar is played (first / second ending); empty = always. */
  endings: number[]
}

const PITCH_CLASS = (step: string) => STEP_SEMITONES[step.toUpperCase()] ?? 0

function directionAt(el: XmlElement, cursor: number, divisions: number): number {
  const offset = Number(childText(el, 'offset') ?? 0) || 0
  return (cursor + offset) / divisions
}

export function parseScore(xml: string, fileName = ''): Score {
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
    'Bản nhạc'

  const scoreParts = childrenNamed(child(root, 'part-list'), 'score-part')
  const partEls = childrenNamed(root, 'part')
  if (partEls.length === 0) throw new ScoreImportError('File không có bè nào.')

  const parts: ScorePart[] = []
  /** Written bars per part, by bar index. */
  const bars: WrittenBar[][] = []
  let graces = 0

  partEls.forEach((partEl, p) => {
    const name =
      childText(
        scoreParts.find((s) => s.attrs.id === partEl.attrs.id),
        'part-name',
      ) || `Bè ${p + 1}`
    let divisions = 1
    let staves = 1
    let transpose = 0
    let beatsPerBar = 4
    /** Passes of the first/second ending that is open, which may span several bars. */
    let openEnding: number[] | null = null
    const partBars: WrittenBar[] = []

    for (const measure of childrenNamed(partEl, 'measure')) {
      const bar: WrittenBar = {
        number: measure.attrs.number ?? String(partBars.length + 1),
        duration: 0,
        notes: [],
        events: [],
        forward: false,
        backward: 0,
        endings: [],
      }
      let cursor = 0
      let furthest = 0
      let lastStart = 0
      for (const el of measure.children) {
        switch (el.name) {
          case 'attributes': {
            const d = Number(childText(el, 'divisions'))
            if (d > 0) divisions = d
            const s = Number(childText(el, 'staves'))
            if (s > 0) staves = s
            const t = child(el, 'transpose')
            if (t) {
              transpose =
                (Number(childText(t, 'chromatic')) || 0) +
                12 * (Number(childText(t, 'octave-change')) || 0)
            }
            const time = child(el, 'time')
            const beats = Number(childText(time, 'beats'))
            const type = Number(childText(time, 'beat-type'))
            if (beats > 0 && type > 0) beatsPerBar = (beats * 4) / type
            break
          }
          case 'backup':
            cursor -= Number(childText(el, 'duration')) || 0
            break
          case 'forward':
            cursor += Number(childText(el, 'duration')) || 0
            furthest = Math.max(furthest, cursor)
            break
          case 'direction':
          case 'sound': {
            const at = el.name === 'sound' ? cursor / divisions : directionAt(el, cursor, divisions)
            const sound = el.name === 'sound' ? el : child(el, 'sound')
            const tempo = Number(sound?.attrs.tempo)
            if (tempo > 0) bar.events.push({ part: p, at, kind: 'tempo', value: tempo })
            const dynamicsPct = Number(sound?.attrs.dynamics)
            let velocity: number | undefined
            for (const type of childrenNamed(el, 'direction-type')) {
              const marks = child(type, 'dynamics')
              const mark = marks?.children[0]?.name
              if (mark && DYNAMICS[mark] !== undefined) velocity = DYNAMICS[mark]
            }
            if (velocity === undefined && dynamicsPct > 0) {
              velocity = Math.min(1, ((dynamicsPct / 100) * 90) / 127)
            }
            if (velocity !== undefined)
              bar.events.push({ part: p, at, kind: 'velocity', value: velocity })
            break
          }
          case 'barline': {
            const repeat = child(el, 'repeat')
            if (repeat?.attrs.direction === 'forward') bar.forward = true
            if (repeat?.attrs.direction === 'backward') {
              bar.backward = Math.max(2, Number(repeat.attrs.times) || 2)
            }
            const ending = child(el, 'ending')
            if (ending?.attrs.type === 'start') {
              openEnding = (ending.attrs.number ?? '')
                .split(/[,\s]+/)
                .map(Number)
                .filter((n) => n > 0)
              bar.endings = openEnding
            } else if (ending) {
              // stop or discontinue: this bar is the ending's last.
              bar.endings = openEnding ?? []
              openEnding = null
            }
            break
          }
          case 'note': {
            if (child(el, 'grace')) {
              graces++
              break
            }
            const chord = child(el, 'chord') !== undefined
            const duration = Number(childText(el, 'duration')) || 0
            const start = chord ? lastStart : cursor
            if (!chord) {
              lastStart = cursor
              cursor += duration
              furthest = Math.max(furthest, cursor)
            }
            if (child(el, 'cue')) break
            const pitch = child(el, 'pitch')
            if (!pitch) break
            const ties = [
              ...childrenNamed(el, 'tie'),
              ...childrenNamed(child(el, 'notations'), 'tied'),
            ].map((t) => t.attrs.type)
            const alter = Math.round(Number(childText(pitch, 'alter') ?? 0) || 0)
            const octave = Number(childText(pitch, 'octave') ?? 4)
            bar.notes.push({
              part: p,
              staff: Math.max(1, Number(childText(el, 'staff')) || 1),
              midi:
                (octave + 1) * 12 +
                PITCH_CLASS(childText(pitch, 'step') ?? 'C') +
                alter +
                transpose,
              at: start / divisions,
              duration: duration / divisions,
              tieStart: ties.includes('start'),
              tieStop: ties.includes('stop'),
            })
            break
          }
        }
      }
      bar.duration =
        measure.attrs.implicit === 'yes' || furthest > 0 ? furthest / divisions : beatsPerBar
      if (openEnding && bar.endings.length === 0) bar.endings = openEnding
      partBars.push(bar)
    }
    parts.push({ name, staves, violin: VIOLIN.test(name) })
    bars.push(partBars)
  })

  // Bars line up across parts; a bar lasts as long as its longest part.
  const barCount = Math.max(...bars.map((b) => b.length))
  const written = Array.from({ length: barCount }, (_, i) => {
    const same = bars.map((b) => b[i]).filter((b) => b !== undefined)
    const first = same[0]!
    return {
      number: first.number,
      duration: Math.max(...same.map((b) => b.duration)),
      notes: same.flatMap((b) => b.notes),
      events: same.flatMap((b) => b.events),
      // Repeats and endings are read from the top part.
      forward: first.forward,
      backward: first.backward,
      endings: first.endings,
    }
  })

  // Unfold repeats: play a section again on a backward repeat, skipping endings not for this pass.
  const order: number[] = []
  let sectionStart = 0
  let pass = 1
  let inEnding = false
  let i = 0
  while (i < written.length && order.length < written.length * 8) {
    const bar = written[i]!
    // Leaving the last ending closes the section: counting starts again.
    if (inEnding && bar.endings.length === 0) {
      pass = 1
      sectionStart = i
    }
    inEnding = bar.endings.length > 0
    if (bar.forward && pass === 1) sectionStart = i
    if (bar.endings.length && !bar.endings.includes(pass)) {
      i++
      continue
    }
    order.push(i)
    if (bar.backward && pass < bar.backward) {
      pass++
      i = sectionStart
      inEnding = false
      continue
    }
    if (bar.backward) {
      pass = 1
      sectionStart = i + 1
    }
    i++
  }

  // Tracks: one per staff of each part.
  const tracks: ScoreTrack[] = []
  const trackOf = new Map<string, number>()
  parts.forEach((part, p) => {
    for (let s = 1; s <= part.staves; s++) {
      trackOf.set(`${p}:${s}`, tracks.length)
      const hand = part.staves === 2 ? (s === 1 ? ' – tay phải' : ' – tay trái') : ''
      const staff = part.staves > 2 ? ` – khuông ${s}` : ''
      tracks.push({ part: p, staff: s, label: `${part.name}${hand}${staff}` })
    }
  })

  const measures: ScoreMeasure[] = []
  const notes: ScoreNote[] = []
  const tempos: ScoreTempo[] = []
  const velocity = parts.map(() => DEFAULT_VELOCITY)
  /** Notes held by a tie, by track and pitch. */
  const openTies = new Map<string, ScoreNote>()
  let t = 0
  for (const index of order) {
    const bar = written[index]!
    measures.push({ number: bar.number, start: t, duration: bar.duration })
    // Events before notes at the same position.
    const items = [
      ...bar.events.map((e) => ({ at: e.at, event: e, note: undefined })),
      ...bar.notes.map((n) => ({ at: n.at + 1e-9, event: undefined, note: n })),
    ].sort((a, b) => a.at - b.at)
    for (const item of items) {
      if (item.event) {
        const e = item.event
        if (e.kind === 'tempo') tempos.push({ at: t + e.at, bpm: e.value })
        else velocity[e.part] = e.value
        continue
      }
      const n = item.note!
      const track = trackOf.get(`${n.part}:${Math.min(n.staff, parts[n.part]!.staves)}`) ?? 0
      const key = `${track}:${n.midi}`
      const held = openTies.get(key)
      if (n.tieStop && held && Math.abs(held.start + held.duration - (t + n.at)) < 1e-6) {
        held.duration += n.duration
        if (!n.tieStart) openTies.delete(key)
        continue
      }
      if (!(n.duration > 0)) continue
      const note: ScoreNote = {
        track,
        midi: n.midi,
        start: t + n.at,
        duration: n.duration,
        velocity: velocity[n.part]!,
      }
      notes.push(note)
      if (n.tieStart) openTies.set(key, note)
      else openTies.delete(key)
    }
    t += bar.duration
  }
  notes.sort((a, b) => a.start - b.start || a.midi - b.midi)
  if (notes.length === 0) throw new ScoreImportError('Không tìm thấy nốt nào trong file.')

  // Tempo map: one tempo per position, the first at 0.
  tempos.sort((a, b) => a.at - b.at)
  const tempoMap: ScoreTempo[] = []
  for (const tempo of tempos) {
    const last = tempoMap[tempoMap.length - 1]
    if (last && Math.abs(last.at - tempo.at) < 1e-6) last.bpm = tempo.bpm
    else if (!last || last.bpm !== tempo.bpm) tempoMap.push({ ...tempo })
  }
  const tempoFromFile = tempoMap.length > 0
  if (!tempoFromFile) tempoMap.push({ at: 0, bpm: DEFAULT_SCORE_BPM })
  tempoMap[0]!.at = 0

  if (graces) warnings.push(`Bỏ qua ${graces} nốt hoa mỹ (nốt láy).`)
  if (!tempoFromFile) warnings.push(`File không ghi tempo; app dùng ${DEFAULT_SCORE_BPM} BPM.`)
  if (order.length > written.length) {
    warnings.push('Các đoạn nhắc lại được phát đủ số lần (chưa hỗ trợ D.C., D.S. và Coda).')
  }

  return {
    title: title.slice(0, 120),
    parts,
    tracks,
    notes,
    measures,
    tempos: tempoMap,
    tempoFromFile,
    length: t,
    warnings,
  }
}

/**
 * Seconds from the start to quarter position `q`, following the tempo map; `speed` scales every
 * tempo (1 = as written, 0.5 = half as fast).
 */
export function secondsAt(tempos: readonly ScoreTempo[], q: number, speed = 1): number {
  let seconds = 0
  for (let k = 0; k < tempos.length; k++) {
    const from = tempos[k]!.at
    if (q <= from) break
    const to = Math.min(q, tempos[k + 1]?.at ?? Infinity)
    seconds += ((to - from) * 60) / tempos[k]!.bpm
  }
  return seconds / speed
}

/** Quarter position reached after `seconds` (the inverse of secondsAt). */
export function quarterAt(tempos: readonly ScoreTempo[], seconds: number, speed = 1): number {
  let left = seconds * speed
  for (let k = 0; k < tempos.length; k++) {
    const tempo = tempos[k]!
    const span = tempos[k + 1] ? ((tempos[k + 1]!.at - tempo.at) * 60) / tempo.bpm : Infinity
    if (left <= span) return tempo.at + (left * tempo.bpm) / 60
    left -= span
  }
  return 0
}

/** Index of the bar at quarter position `q` (the last bar past the end). */
export function measureAt(measures: readonly ScoreMeasure[], q: number): number {
  let lo = 0
  let hi = measures.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (measures[mid]!.start <= q + 1e-9) lo = mid
    else hi = mid - 1
  }
  return lo
}
