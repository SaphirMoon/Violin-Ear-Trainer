import { describe, expect, it } from 'vitest'
import { getRun } from '../theory/scales'
import { hzFromCents, midiToHz } from '../theory/pitch'
import type { TraceSample } from './heldNote'
import { segmentNotes, type NoteSegment } from './scale'
import {
  alignRun,
  alignRunSegments,
  classifyNote,
  compareRuns,
  scoreMeasured,
  summarizeRun,
} from './scaleScore'

const hz = (midi: number, cents = 0) => hzFromCents(midiToHz(midi), cents)
const seg = (midi: number, cents = 0, start = 0): NoteSegment => ({
  start,
  end: start + 0.4,
  medianHz: hz(midi, cents),
})

describe('classifyNote (FR-SC-08)', () => {
  it('uses the in-tune tolerance for flat and sharp', () => {
    expect(classifyNote(69, hz(69, 4), 440, 10)).toMatchObject({ status: 'ok' })
    expect(classifyNote(69, hz(69, 10), 440, 10).status).toBe('ok')
    expect(classifyNote(69, hz(69, 12), 440, 10)).toMatchObject({ status: 'sharp' })
    expect(classifyNote(69, hz(69, -30), 440, 10)).toMatchObject({ status: 'flat' })
    expect(classifyNote(69, hz(69, -30), 440, 10).cents).toBeCloseTo(-30)
    expect(classifyNote(69, hz(69, 12), 440, 15).status).toBe('ok')
  })

  it('calls a note more than 50 cents off and nearer another semitone a wrong note', () => {
    const f = classifyNote(66, hz(65, 3), 440, 10) // F♯4 expected, F4 played
    expect(f.status).toBe('wrong')
    expect(f.playedMidi).toBe(65)
    expect(f.cents).toBeCloseTo(-97)
    expect(classifyNote(66, hz(66, 49), 440, 10).status).toBe('sharp')
    expect(classifyNote(66, hz(66, -60), 440, 10)).toMatchObject({
      status: 'wrong',
      playedMidi: 65,
    })
  })

  it('marks a missing pitch as missed and follows A4', () => {
    expect(classifyNote(69, null, 440, 10)).toEqual({ midi: 69, status: 'missed', cents: null })
    expect(classifyNote(69, 442, 442, 10).status).toBe('ok')
    expect(classifyNote(69, 440, 442, 5).status).toBe('flat')
  })
})

describe('alignRun (Tự kéo)', () => {
  const run = getRun('G', 'major').notes.map((n) => n.midi)

  it('matches a cleanly played run note for note', () => {
    const measured = alignRun(
      run.map((m, i) => seg(m, (i % 3) * 4 - 4, i)),
      run,
      440,
    )
    expect(measured.every((h) => h !== null)).toBe(true)
    const results = scoreMeasured(measured, run, 440, 10)
    expect(results.every((r) => r.status === 'ok')).toBe(true)
  })

  it('keeps a wrong note in place and marks a skipped note as missed', () => {
    // F instead of F♯4 (index 6); D4 (index 4) skipped; an extra slip before the end.
    const played = run.map((m, i) => seg(i === 6 ? 65 : m, 0, i)).filter((_, i) => i !== 4)
    played.splice(20, 0, seg(80, 0, 19.5))
    const results = scoreMeasured(alignRun(played, run, 440), run, 440, 10)
    expect(results[4]!.status).toBe('missed')
    expect(results[6]).toMatchObject({ status: 'wrong', playedMidi: 65 })
    expect(results.filter((r) => r.status === 'ok')).toHaveLength(run.length - 2)
  })

  it('gives the matched segment per note, to find each note in the recording (FR-SC-11)', () => {
    const played = run.map((m, i) => seg(m, 0, i)).filter((_, i) => i !== 4)
    const matched = alignRunSegments(played, run, 440)
    expect(matched[4]).toBeNull()
    expect(matched[5]).toMatchObject({ start: 5, end: 5.4 })
    expect(matched[0]).toBe(played[0])
  })

  it('handles empty input', () => {
    expect(alignRun([], run, 440).every((h) => h === null)).toBe(true)
    expect(alignRun([seg(60)], [], 440)).toEqual([])
  })

  it('works on a pitch trace split by segmentNotes', () => {
    const arp = getRun('A', 'minorArpeggio').notes.map((n) => n.midi)
    const trace: TraceSample[] = []
    let t = 0
    arp.forEach((m, i) => {
      for (const end = t + 0.4; t < end; t += 1 / 47) trace.push({ t, hz: hz(m, i === 3 ? 18 : 2) })
      for (const end = t + 0.06; t < end; t += 1 / 47) trace.push({ t, hz: null })
    })
    const results = scoreMeasured(alignRun(segmentNotes(trace), arp, 440), arp, 440, 10)
    expect(results.map((r) => r.status)).toEqual(arp.map((_, i) => (i === 3 ? 'sharp' : 'ok')))
    expect(results[3]!.cents).toBeCloseTo(18, 0)
  })
})

describe('summarizeRun and compareRuns', () => {
  const results = scoreMeasured(
    [hz(55, 2), hz(57, -14), hz(59, 25), hz(59), null, hz(64, -40)],
    [55, 57, 59, 60, 62, 64],
    440,
    10,
  )

  it('counts statuses, mean deviation and worst notes', () => {
    const s = summarizeRun(results)
    expect(s.counts).toEqual({ ok: 1, flat: 2, sharp: 1, wrong: 1, missed: 1 })
    expect(s.total).toBe(6)
    expect(s.meanAbsCents!).toBeCloseTo((2 + 14 + 25 + 40) / 4)
    expect(s.worst).toEqual([5, 2, 1])
    expect(summarizeRun(results, 1).worst).toEqual([5])
  })

  it('has no mean when nothing was played', () => {
    const s = summarizeRun(scoreMeasured([null, null], [60, 62], 440, 10))
    expect(s.meanAbsCents).toBeNull()
    expect(s.counts.missed).toBe(2)
  })

  it('compares with the previous take of the same run', () => {
    const now = summarizeRun(results)
    const before = { counts: { ...now.counts, ok: 0 }, meanAbsCents: 30 }
    const c = compareRuns(now, before)
    expect(c.okDelta).toBe(1)
    expect(c.meanAbsDelta!).toBeCloseTo(now.meanAbsCents! - 30)
    expect(compareRuns(now, { ...before, meanAbsCents: null }).meanAbsDelta).toBeNull()
  })
})
