import { describe, expect, it } from 'vitest'
import { finalNoteBeats } from '../theory/notation'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { getRun } from '../theory/scales'
import { gridLatencySeconds, gridMeasure, heardTestTone, type TimedPitch } from './gridScore'
import { buildTimeline } from './rhythm'
import { scoreMeasured, summarizeRun } from './scaleScore'

const FPS = 47
const START = 10 // AudioContext time of the timeline start

const run = getRun('G', 'major')
const midis = run.notes.map((n) => n.midi)
const timeline = buildTimeline(midis.length, {
  bpm: 90,
  notesPerBeat: 1,
  meter: run.meter,
  finalBeats: finalNoteBeats(midis.length, run.meter, 1),
})
const notes = timeline.notes.map((n) => ({ start: START + n.start, duration: n.duration }))

/** A player following the grid `delay` s late, each note `cents` off, with short bow gaps. */
function play(
  played: readonly number[],
  { delay = 0, centsOff = 0, gap = 0.05, skip = [] as number[] } = {},
): TimedPitch[] {
  const out: TimedPitch[] = []
  for (let t = START; t < START + timeline.total + 1; t += 1 / FPS) {
    const i = notes.findIndex((n) => t - delay >= n.start && t - delay < n.start + n.duration)
    const n = notes[i]
    const sounding = n && !skip.includes(i) && t - delay < n.start + n.duration - gap
    out.push({ t, hz: sounding ? hzFromCents(midiToHz(played[i]!), centsOff) : null })
  }
  return out
}

const score = (samples: TimedPitch[], latency = 0.02) =>
  scoreMeasured(gridMeasure(samples, notes, { latency }), midis, 440, 10)

describe('gridMeasure (FR-SC-05, FR-SC-08)', () => {
  it('scores an in-tune take as all in tune', () => {
    const results = score(play(midis))
    expect(results.every((r) => r.status === 'ok')).toBe(true)
    expect(Math.max(...results.map((r) => Math.abs(r.cents!)))).toBeLessThan(0.5)
  })

  it('reads every note of a take 20 cents sharp as sharp by about 20', () => {
    const results = score(play(midis, { centsOff: 20 }))
    for (const r of results) {
      expect(r.status).toBe('sharp')
      expect(r.cents!).toBeCloseTo(20, 0)
    }
  })

  it('compensates a 150 ms delay when the latency is known', () => {
    const late = play(midis, { delay: 0.15 })
    expect(score(late, 0.15).every((r) => r.status === 'ok')).toBe(true)
    // The window looks early in each slot: without compensation it lands on the previous note.
    const early = { from: 0, to: 0.2 }
    const raw = gridMeasure(late, notes, { latency: 0, ...early })
    const uncompensated = scoreMeasured(raw, midis, 440, 10)
    expect(uncompensated.filter((r) => r.status === 'wrong').length).toBeGreaterThan(20)
    const fixed = gridMeasure(late, notes, { latency: 0.15, ...early })
    expect(scoreMeasured(fixed, midis, 440, 10).every((r) => r.status === 'ok')).toBe(true)
  })

  it('reports F played instead of F♯ as a wrong note F', () => {
    const played = [...midis]
    played[6] = 65 // F4 instead of F♯4
    const results = score(play(played))
    expect(results[6]).toMatchObject({ status: 'wrong', playedMidi: 65 })
    expect(results.filter((r) => r.status === 'ok')).toHaveLength(midis.length - 1)
  })

  it('marks notes with too little pitch as missed', () => {
    const results = score(play(midis, { skip: [3, 10] }))
    expect(results[3]!.status).toBe('missed')
    expect(results[10]!.status).toBe('missed')
    expect(summarizeRun(results).counts.missed).toBe(2)
    // Nothing captured at all: everything missed.
    expect(gridMeasure([], notes, { latency: 0 }).every((h) => h === null)).toBe(true)
  })

  it('keeps a note whose window is only partly pitched above the voiced threshold', () => {
    const n = { start: 0, duration: 1 }
    const frames: TimedPitch[] = Array.from({ length: 30 }, (_, k) => ({
      t: 0.3 + k * 0.02,
      hz: k % 2 ? 440 : null,
    }))
    expect(gridMeasure(frames, [n], { latency: 0 })[0]).toBe(440)
    expect(gridMeasure(frames, [n], { latency: 0, minVoiced: 0.6 })[0]).toBeNull()
  })
})

describe('latency and leak check', () => {
  it('prefers the calibrated delay and adds the input path', () => {
    expect(gridLatencySeconds(150, 30)).toBeCloseTo(0.17)
    expect(gridLatencySeconds(0, 30)).toBeCloseTo(0.05)
    expect(gridLatencySeconds(0, -5)).toBeCloseTo(0.02)
  })

  it('detects the test tone in the microphone', () => {
    const tone = hzFromCents(midiToHz(74), 50)
    const leak = Array.from({ length: 40 }, (_, k) => ({ t: k, hz: k < 20 ? tone * 1.005 : null }))
    expect(heardTestTone(leak, tone)).toBe(true)
    const quiet = Array.from({ length: 40 }, (_, k) => ({ t: k, hz: k < 5 ? tone : null }))
    expect(heardTestTone(quiet, tone)).toBe(false)
    const other = Array.from({ length: 40 }, (_, k) => ({ t: k, hz: 443 }))
    expect(heardTestTone(other, tone)).toBe(false)
    expect(heardTestTone([], tone)).toBe(false)
  })

  it('ignores a faint bleed from headphones', () => {
    const tone = hzFromCents(midiToHz(74), 50)
    const at = (db: number) => Array.from({ length: 40 }, (_, k) => ({ t: k, hz: tone, db }))
    expect(heardTestTone(at(-50), tone)).toBe(false)
    expect(heardTestTone(at(-30), tone)).toBe(true)
  })
})
