import { describe, expect, it } from 'vitest'
import { ScoreImportError } from './musicXml'
import { measureAt, parseScore, quarterAt, secondsAt } from './score'

const pitch = (p: string) => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(p)!
  const alter = m[2] === '#' ? '<alter>1</alter>' : m[2] === 'b' ? '<alter>-1</alter>' : ''
  return `<pitch><step>${m[1]}</step>${alter}<octave>${m[3]}</octave></pitch>`
}
const n = (p: string, d: number, extra = '') =>
  `<note>${pitch(p)}<duration>${d}</duration>${extra}</note>`
const chord = (p: string, d: number, extra = '') =>
  `<note><chord/>${pitch(p)}<duration>${d}</duration>${extra}</note>`
const rest = (d: number, extra = '') => `<note><rest/><duration>${d}</duration>${extra}</note>`
const backup = (d: number) => `<backup><duration>${d}</duration></backup>`
const dyn = (mark: string) =>
  `<direction><direction-type><dynamics><${mark}/></dynamics></direction-type></direction>`
const tempo = (bpm: number) => `<direction><sound tempo="${bpm}"/></direction>`

/** Piano (2 staves) and violin, 4/4, divisions 2 (an eighth is 1). */
function score(piano: string[], violin: string[] = []) {
  const measures = (bars: string[], attrs: string) =>
    bars.map((b, i) => `<measure number="${i + 1}">${i === 0 ? attrs : ''}${b}</measure>`).join('')
  const time = '<time><beats>4</beats><beat-type>4</beat-type></time>'
  return `<?xml version="1.0"?>
<score-partwise version="4.0">
  <movement-title>Sonatina</movement-title>
  <part-list>
    <score-part id="P1"><part-name>Piano</part-name></score-part>
    <score-part id="P2"><part-name>Violin</part-name></score-part>
  </part-list>
  <part id="P1">${measures(piano, `<attributes><divisions>2</divisions><staves>2</staves>${time}</attributes>`)}</part>
  <part id="P2">${measures(violin, `<attributes><divisions>2</divisions>${time}</attributes>`)}</part>
</score-partwise>`
}

describe('parseScore (FR-LS-01)', () => {
  it('reads both hands, chords, the other part, ties, tempo and dynamics', () => {
    const s = parseScore(
      score(
        [
          tempo(90) +
            dyn('p') +
            n('C5', 4, '<staff>1</staff>') +
            chord('E5', 4, '<staff>1</staff>') +
            n('G5', 4, '<staff>1</staff><tie type="start"/>') +
            backup(8) +
            n('C3', 8, '<staff>2</staff>'),
          n('G5', 2, '<staff>1</staff><tie type="stop"/>') +
            dyn('f') +
            n('A5', 6, '<staff>1</staff>') +
            backup(8) +
            '<note><grace/>' +
            pitch('B2') +
            '</note>' +
            rest(4, '<staff>2</staff>') +
            tempo(120) +
            n('G2', 4, '<staff>2</staff>'),
        ],
        [n('E4', 8), n('F#4', 8)],
      ),
    )
    expect(s.title).toBe('Sonatina')
    expect(s.tracks.map((t) => t.label)).toEqual(['Piano – tay phải', 'Piano – tay trái', 'Violin'])
    expect(s.parts.map((p) => p.violin)).toEqual([false, true])
    expect(s.notes.map((x) => [x.track, x.midi, x.start, x.duration])).toEqual([
      [1, 48, 0, 4],
      [2, 64, 0, 4],
      [0, 72, 0, 2],
      [0, 76, 0, 2],
      [0, 79, 2, 3],
      [2, 66, 4, 4],
      [0, 81, 5, 3],
      [1, 43, 6, 2],
    ])
    expect(s.notes.find((x) => x.midi === 72)!.velocity).toBeCloseTo(0.42)
    expect(s.notes.find((x) => x.midi === 81)!.velocity).toBeCloseTo(0.76)
    expect(s.tempos).toEqual([
      { at: 0, bpm: 90 },
      { at: 6, bpm: 120 },
    ])
    expect(s.length).toBe(8)
    expect(s.measures.map((m) => m.start)).toEqual([0, 4])
    expect(s.warnings).toEqual(['Bỏ qua 1 nốt hoa mỹ (nốt láy).'])
  })

  it('unfolds repeats with first and second endings, then a second repeat', () => {
    const bar = (p: string) => n(p, 8)
    const fwd = '<barline location="left"><repeat direction="forward"/></barline>'
    const back = '<barline location="right"><repeat direction="backward"/></barline>'
    const end = (num: string, type: string, loc = 'left') =>
      `<barline location="${loc}"><ending number="${num}" type="${type}"/></barline>`
    const s = parseScore(
      score([
        bar('C4'),
        fwd + bar('D4'),
        end('1', 'start') + bar('E4'),
        bar('F4') + end('1', 'stop', 'right') + back,
        end('2', 'start') + bar('G4') + end('2', 'discontinue', 'right'),
        fwd + bar('A4') + back,
        bar('B4'),
      ]),
    )
    expect(s.measures.map((m) => m.number)).toEqual(['1', '2', '3', '4', '2', '5', '6', '6', '7'])
    expect(s.notes.map((x) => x.midi)).toEqual([60, 62, 64, 65, 62, 67, 69, 69, 71])
    expect(s.warnings).toContain(
      'Các đoạn nhắc lại được phát đủ số lần (chưa hỗ trợ D.C., D.S. và Coda).',
    )
  })

  it('sounds transposing instruments at concert pitch and assumes a tempo', () => {
    const s = parseScore(
      score([
        '<attributes><transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose></attributes>' +
          n('D5', 8),
      ]),
    )
    expect(s.notes[0]!.midi).toBe(72)
    expect(s.tempoFromFile).toBe(false)
    expect(s.tempos).toEqual([{ at: 0, bpm: 100 }])
  })

  it('refuses files without notes', () => {
    expect(() => parseScore(score([rest(8)]))).toThrow(ScoreImportError)
    expect(() => parseScore('<score-timewise/>')).toThrow('timewise')
  })
})

describe('tempo map and bars', () => {
  const tempos = [
    { at: 0, bpm: 60 },
    { at: 4, bpm: 120 },
  ]

  it('converts between quarters and seconds at any speed', () => {
    expect(secondsAt(tempos, 4)).toBe(4)
    expect(secondsAt(tempos, 6)).toBe(5)
    expect(secondsAt(tempos, 6, 2)).toBe(2.5)
    expect(quarterAt(tempos, 5)).toBe(6)
    expect(quarterAt(tempos, 2.5, 2)).toBeCloseTo(6)
    expect(quarterAt(tempos, 2)).toBe(2)
  })

  it('finds the bar at a position', () => {
    const measures = [
      { number: '1', start: 0, duration: 4 },
      { number: '2', start: 4, duration: 4 },
    ]
    expect(measureAt(measures, 0)).toBe(0)
    expect(measureAt(measures, 3.99)).toBe(0)
    expect(measureAt(measures, 4)).toBe(1)
    expect(measureAt(measures, 99)).toBe(1)
  })
})
