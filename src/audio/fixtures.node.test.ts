import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { noteToMidi } from '../theory/notes'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { median, trackSignal } from './detector'
import { parseWav } from './wav'

/**
 * Labelled recordings (FR-PL-01 acceptance): put files in tests/fixtures/violin named
 * "<note>_<cents>.wav", e.g. "A4_+12.wav" or "G3_-5.wav". Median error must be ≤ 3 cents.
 */
const FIXTURES = join(process.cwd(), 'tests', 'fixtures', 'violin')
const recordings = existsSync(FIXTURES)
  ? readdirSync(FIXTURES).filter((f: string) => /^[A-G](#|b)?-?\d_[+-]?\d+(\.\d+)?\.wav$/i.test(f))
  : []

describe.skipIf(recordings.length === 0)('labelled violin recordings', () => {
  it.each(recordings)('%s', (file: string) => {
    const [note, centsText] = file.replace(/\.wav$/i, '').split('_')
    const expected = hzFromCents(midiToHz(noteToMidi(note!)), Number(centsText))
    const bytes = readFileSync(join(FIXTURES, file))
    const wav = parseWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
    const results = trackSignal(wav.channels[0]!, { sampleRate: wav.sampleRate })
    const cents = results
      .filter((r) => r.time > 0.3 && r.frame.hz !== null)
      .map((r) => 1200 * Math.log2(r.frame.hz! / expected))
    expect(Math.abs(median(cents))).toBeLessThanOrEqual(3)
  })
})
