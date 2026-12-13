import { describe, expect, it } from 'vitest'
import { parsePiece, pieceNotes } from '../theory/pieceText'
import { importScoreFile, musicXmlToPiece, ScoreImportError } from './musicXml'
import { childText, parseXml } from './xml'

const note = (pitch: string, duration: number, extra = '') => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(pitch)!
  const alter = m[2] === '#' ? '<alter>1</alter>' : m[2] === 'b' ? '<alter>-1</alter>' : ''
  return `<note><pitch><step>${m[1]}</step>${alter}<octave>${m[3]}</octave></pitch><duration>${duration}</duration>${extra}</note>`
}
const rest = (duration: number) => `<note><rest/><duration>${duration}</duration></note>`

function score(
  measures: string[],
  { time = '<beats>3</beats><beat-type>4</beat-type>', fifths = 1 } = {},
) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>Minuet &amp; Trio</work-title></work>
  <part-list>
    <score-part id="P1"><part-name>Piano</part-name></score-part>
    <score-part id="P2"><part-name>Violin I</part-name></score-part>
  </part-list>
  <part id="P1"><measure number="1">${note('C3', 12)}</measure></part>
  <part id="P2">
    <measure number="0" implicit="yes">
      <attributes><divisions>4</divisions><key><fifths>${fifths}</fifths></key><time>${time}</time></attributes>
      ${note('D4', 4)}
    </measure>
    ${measures.map((m, i) => `<measure number="${i + 1}">${m}</measure>`).join('\n')}
  </part>
</score-partwise>`
}

describe('parseXml', () => {
  it('reads elements, attributes, entities, CDATA and skips comments', () => {
    const root = parseXml(
      '<?xml version="1.0"?><!-- c --><a x="1 &lt; 2" y=\'q\'><b>t&#233;&#x41;</b><c/><![CDATA[<raw>]]></a>',
    )
    expect(root.attrs).toEqual({ x: '1 < 2', y: 'q' })
    expect(childText(root, 'b')).toBe('téA')
    expect(root.children.map((c) => c.name)).toEqual(['b', 'c'])
    expect(root.text).toBe('<raw>')
    expect(() => parseXml('<a><b></a>')).toThrow('Mismatched </a>')
  })
})

describe('musicXmlToPiece (FR-SC-13)', () => {
  it('takes the violin part, its key, time, upbeat, ties and rests', () => {
    const piece = musicXmlToPiece(
      score([
        note('G4', 4) + note('A4', 2) + note('B4', 2) + note('C5', 4),
        note('D5', 4, '<tie type="start"/>') + note('D5', 4, '<tie type="stop"/>') + rest(4),
        note('F#5', 8) + note('G5', 4),
      ]),
      'minuet.musicxml',
    )
    expect(piece.title).toBe('Minuet & Trio')
    expect(piece.keySignature).toBe(1)
    expect(piece.beats).toBe(3)
    expect(piece.text).toBe('-:2 D4 | G4 A4:8 B4:8 C5 | D5:2 -:4 | F#5:2 G5')
    expect(piece.warnings).toEqual(['File có 2 bè; app lấy bè “Violin I”.'])
    expect(parsePiece(piece.text, { beats: piece.beats }).errors).toEqual([])
  })

  it('keeps the top of a double stop and reports what it simplified', () => {
    const piece = musicXmlToPiece(
      score(
        [
          note('G4', 4) +
            note('D5', 4, '<chord/>') +
            '<note><grace/><pitch><step>A</step><octave>4</octave></pitch></note>' +
            note('B4', 1, '<type>16th</type>') +
            note('C5', 1, '<type>16th</type>') +
            note('A4', 4) +
            note('E5', 2),
          note('B4', 6, '<tie type="start"/>') +
            note('B4', 4, '<tie type="stop"/>') +
            '<backup><duration>8</duration></backup>' +
            note('G3', 8, '<voice>2</voice>'),
        ],
        { time: '<beats>6</beats><beat-type>8</beat-type>' },
      ),
    )
    expect(piece.beats).toBe(3)
    expect(piece.text).toBe('-:2 D4 | D5 B4:16 C5:16 A4 E5:8 | B4:4.~ B4')
    expect(piece.warnings).toEqual([
      'File có 2 bè; app lấy bè “Violin I”.',
      'Nhịp 6/8 được viết lại thành 3/4 (cùng độ dài ô nhịp).',
      'Bài có nhiều bè hoặc nhiều giọng trên một khuông; app chỉ lấy giọng đầu.',
      '1 chỗ bấm kép hoặc hợp âm: app chỉ giữ nốt cao nhất.',
      'Bỏ qua 1 nốt hoa mỹ (nốt láy).',
      '2 nốt có trường độ app chưa viết được (như móc kép :16). Sửa trong ô Nốt trước khi lưu.',
    ])
    // The sixteenths are left for the player to fix; the parser points at them.
    expect(parsePiece(piece.text, { beats: 3 }).errors.map((e) => e.token)).toEqual([
      'B4:16',
      'C5:16',
    ])
  })

  it('ties across barlines, splits long values and ignores rest-only voices', () => {
    const piece = musicXmlToPiece(
      score(
        [
          note('E5', 4) +
            note('F#5', 12, '<tie type="start"/>') +
            '<backup><duration>16</duration></backup><note><rest measure="yes"/><duration>16</duration><voice>2</voice></note>',
          note('F#5', 2, '<tie type="stop"/>') +
            '<note><rest/><duration>14</duration><type>half</type><dot/><dot/></note>',
          note('A4', 14, '<type>half</type><dot/><dot/>') + note('B4', 2, '<tie type="start"/>'),
          note('C5', 16),
        ],
        { time: '<beats>4</beats><beat-type>4</beat-type>' },
      ),
    )
    expect(piece.text).toBe('-:2. D4 | E5 F#5:2.~ | F#5:8 -:2. -:8 | A4:2.~ A4:8 B4:8 |\nC5:1')
    expect(piece.warnings).toEqual([
      'File có 2 bè; app lấy bè “Violin I”.',
      'Bỏ 1 dấu nối không nối tới nốt cùng cao độ ngay sau.',
      '2 nốt hoặc dấu lặng có trường độ như trắng hai chấm được viết thành các nốt nối nhau (~) hoặc nhiều dấu lặng.',
    ])
    const parsed = parsePiece(piece.text, { beats: 4 })
    expect(parsed.errors).toEqual([])
    // The tied F#5 and A4 are one note each: D4 E5 F#5 A4 B4 C5.
    expect(pieceNotes(parsed.events).map((n) => n.midi)).toEqual([62, 76, 78, 69, 71, 72])
  })

  it('refuses what it cannot read', () => {
    const fail = (xml: string) => () => musicXmlToPiece(xml)
    expect(fail('<score-timewise/>')).toThrow(ScoreImportError)
    expect(fail('<html><body/></html>')).toThrow('không phải bản nhạc')
    expect(fail('not xml <')).toThrow('không phải XML')
    expect(fail(score([], { time: '<beats>5</beats><beat-type>4</beat-type>' }))).toThrow(
      'Nhịp 5/4 chưa hỗ trợ',
    )
    expect(
      fail('<score-partwise><part-list/><part id="P1"><measure/></part></score-partwise>'),
    ).toThrow('Không tìm thấy nốt')
  })
})

/** A one-file zip in the .mxl layout, deflated like a real export. */
async function deflateRaw(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function mxl(files: Record<string, string>): Promise<Uint8Array> {
  const enc = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = enc.encode(name)
    const data = await deflateRaw(enc.encode(content))
    const local = new Uint8Array(30 + nameBytes.length + data.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(8, 8, true)
    lv.setUint32(18, data.length, true)
    lv.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)
    local.set(data, 30 + nameBytes.length)
    const central = new Uint8Array(46 + nameBytes.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(10, 8, true)
    cv.setUint32(20, data.length, true)
    cv.setUint16(28, nameBytes.length, true)
    cv.setUint32(42, offset, true)
    central.set(nameBytes, 46)
    locals.push(local)
    centrals.push(central)
    offset += local.length
  }
  const cdSize = centrals.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, centrals.length, true)
  ev.setUint16(10, centrals.length, true)
  ev.setUint32(12, cdSize, true)
  ev.setUint32(16, offset, true)
  const out = new Uint8Array(offset + cdSize + 22)
  let p = 0
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, p)
    p += part.length
  }
  return out
}

describe('importScoreFile', () => {
  const xml = score([note('G4', 12)])

  it('reads plain MusicXML', async () => {
    const piece = await importScoreFile('a.musicxml', new TextEncoder().encode(xml))
    expect(piece.text).toBe('-:2 D4 | G4:2.')
    expect(piece.bpm).toBeUndefined()
  })

  it('takes the first tempo mark', () => {
    const withTempo = (direction: string) =>
      musicXmlToPiece(score([direction + note('G4', 12)])).bpm
    expect(withTempo('<direction><sound tempo="72.4"/></direction>')).toBe(72)
    expect(
      withTempo(
        '<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>',
      ),
    ).toBe(90)
    expect(
      withTempo(
        '<direction><direction-type><metronome><beat-unit>half</beat-unit><per-minute>60</per-minute></metronome></direction-type></direction>',
      ),
    ).toBe(120)
    expect(withTempo('<direction><sound dynamics="80"/></direction>')).toBeUndefined()
  })

  it('reads the score named in an .mxl container', async () => {
    const bytes = await mxl({
      'META-INF/container.xml':
        '<container><rootfiles><rootfile full-path="score/main.xml"/></rootfiles></container>',
      'score/other.xml': '<nothing/>',
      'score/main.xml': xml,
    })
    const piece = await importScoreFile('a.mxl', bytes)
    expect(piece.text).toBe('-:2 D4 | G4:2.')
  })

  it('reports a broken archive', async () => {
    const bytes = (await mxl({ 'a.xml': xml })).slice(0, 40)
    await expect(importScoreFile('a.mxl', bytes)).rejects.toThrow(ScoreImportError)
  })
})
