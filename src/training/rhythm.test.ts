import { describe, expect, it } from 'vitest'
import {
  MAX_BPM,
  MIN_BPM,
  buildEventTimeline,
  buildTimeline,
  clampTempo,
  maxBpm,
  noteIndexAt,
} from './rhythm'

describe('clampTempo (FR-SC-07)', () => {
  it('keeps the tempo within 30–160 BPM', () => {
    expect(clampTempo(10, 1)).toBe(MIN_BPM)
    expect(clampTempo(200, 1)).toBe(MAX_BPM)
    expect(clampTempo(72.4, 1)).toBe(72)
    expect(clampTempo(Number.NaN, 1)).toBe(60)
  })

  it('keeps every note at least 0.25 s long', () => {
    expect(maxBpm(1)).toBe(160)
    expect(maxBpm(2)).toBe(120)
    expect(clampTempo(160, 2)).toBe(120)
    expect(60 / clampTempo(160, 2) / 2).toBeGreaterThanOrEqual(0.25)
  })
})

describe('buildTimeline', () => {
  it('counts in one bar, then places notes on the beat grid', () => {
    const t = buildTimeline(29, { bpm: 60, notesPerBeat: 1, meter: { beats: 4 }, finalBeats: 4 })
    expect(t.beatSeconds).toBe(1)
    expect(t.musicStart).toBe(4)
    expect(t.notes[0]).toEqual({ start: 4, duration: 1 })
    expect(t.notes[28]).toEqual({ start: 32, duration: 4 })
    expect(t.total).toBe(36)
    // 4 count-in clicks and 32 beats of music, accents on every bar line.
    expect(t.clicks).toHaveLength(36)
    expect(t.clicks.filter((c) => c.countIn)).toHaveLength(4)
    expect(t.clicks.filter((c) => c.accent).map((c) => c.time)).toEqual([
      0, 4, 8, 12, 16, 20, 24, 28, 32,
    ])
  })

  it('halves the grid with two notes per beat and uses 3/4 bars', () => {
    const t = buildTimeline(13, { bpm: 120, notesPerBeat: 2, meter: { beats: 3 }, finalBeats: 3 })
    expect(t.beatSeconds).toBe(0.5)
    expect(t.musicStart).toBe(1.5)
    expect(t.notes[1]!.start - t.notes[0]!.start).toBe(0.25)
    expect(t.notes[12]!.duration).toBe(1.5)
    expect(t.total).toBeCloseTo(1.5 + 12 * 0.25 + 1.5)
    expect(t.clicks.filter((c) => c.accent)).toHaveLength(4)
  })

  it('clamps the tempo and defaults the last note to one step', () => {
    const t = buildTimeline(3, { bpm: 400, notesPerBeat: 2, meter: { beats: 4 }, countInBars: 0 })
    expect(t.musicStart).toBe(0)
    expect(t.notes.map((n) => n.duration)).toEqual([0.25, 0.25, 0.25])
    expect(t.clicks.every((c) => !c.countIn)).toBe(true)
  })

  it('handles an empty run', () => {
    const t = buildTimeline(0, { bpm: 60, notesPerBeat: 1, meter: { beats: 4 } })
    expect(t.notes).toEqual([])
    expect(t.total).toBe(4)
    expect(noteIndexAt(t, 5)).toBe(-1)
  })
})

describe('noteIndexAt', () => {
  const t = buildTimeline(5, { bpm: 60, notesPerBeat: 1, meter: { beats: 4 }, finalBeats: 2 })

  it('finds the note sounding at a time', () => {
    expect(noteIndexAt(t, 0)).toBe(-1)
    expect(noteIndexAt(t, 3.99)).toBe(-1)
    expect(noteIndexAt(t, 4)).toBe(0)
    expect(noteIndexAt(t, 5.5)).toBe(1)
    expect(noteIndexAt(t, 8)).toBe(4)
    expect(noteIndexAt(t, 9.9)).toBe(4)
    expect(noteIndexAt(t, 10)).toBe(-1)
  })

  it('works for a single note', () => {
    const one = buildTimeline(1, { bpm: 60, notesPerBeat: 1, meter: { beats: 4 }, finalBeats: 4 })
    expect(noteIndexAt(one, 5)).toBe(0)
    expect(noteIndexAt(one, 8.5)).toBe(-1)
  })
})

describe('buildEventTimeline (FR-SC-12)', () => {
  // 2/4 at 120 BPM: quarter, two eighths | half rest | half note.
  const t = buildEventTimeline(
    [{ beats: 1 }, { beats: 0.5 }, { beats: 0.5 }, { beats: 2, rest: true }, { beats: 2 }],
    { bpm: 120, notesPerBeat: 2, meter: { beats: 2 } },
  )

  it('times notes of any length and leaves rests silent', () => {
    expect(t.musicStart).toBe(1)
    expect(t.notes).toEqual([
      { start: 1, duration: 0.5 },
      { start: 1.5, duration: 0.25 },
      { start: 1.75, duration: 0.25 },
      { start: 3, duration: 1 },
    ])
    expect(t.total).toBe(4)
    expect(t.clicks).toHaveLength(8)
    expect(t.clicks.filter((c) => c.accent)).toHaveLength(4)
  })

  it('finds the note sounding at a time, none during a rest', () => {
    expect(noteIndexAt(t, 1.6)).toBe(1)
    expect(noteIndexAt(t, 1.8)).toBe(2)
    expect(noteIndexAt(t, 2.5)).toBe(-1)
    expect(noteIndexAt(t, 3.9)).toBe(3)
  })
})
