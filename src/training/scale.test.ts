import { describe, expect, it } from 'vitest'
import { hzFromCents, midiToHz } from '../theory/pitch'
import type { TraceSample } from './heldNote'
import {
  alignToScale,
  fingerHeatmap,
  firstPositionFingering,
  scaleNotes,
  scoreScale,
  segmentNotes,
} from './scale'

const FPS = 47

/** A played scale: each note held `hold` s with a given deviation, short gaps between. */
function playScale(
  midis: number[],
  deviations: number[],
  { hold = 0.45, gap = 0.05, vibrato = 0 } = {},
) {
  const trace: TraceSample[] = []
  let t = 0
  midis.forEach((m, i) => {
    const end = t + hold
    for (; t < end; t += 1 / FPS) {
      const v = vibrato * Math.sin(2 * Math.PI * 5.5 * t)
      trace.push({ t, hz: hzFromCents(midiToHz(m), (deviations[i] ?? 0) + v) })
    }
    for (const stop = t + gap; t < stop; t += 1 / FPS) trace.push({ t, hz: null })
  })
  return trace
}

describe('scaleNotes', () => {
  it('goes up and down with the top note once', () => {
    expect(scaleNotes('G', 1)).toEqual([55, 57, 59, 60, 62, 64, 66, 67, 66, 64, 62, 60, 59, 57, 55])
    const two = scaleNotes('A', 2)
    expect(two[0]).toBe(57) // A3
    expect(Math.max(...two)).toBe(81) // A5
    expect(two).toHaveLength(29)
    expect(scaleNotes('D', 1)[0]).toBe(62)
  })
})

describe('segmentNotes and alignToScale (FR-PL-05)', () => {
  const expected = scaleNotes('D', 1)

  it('splits a cleanly played scale and scores each note', () => {
    const devs = expected.map((_, i) => (i % 3) * 5 - 5) // −5, 0, +5 …
    const segments = segmentNotes(playScale(expected, devs))
    expect(segments).toHaveLength(expected.length)
    const results = alignToScale(segments, expected, 440)
    results.forEach((r, i) => expect(r.cents!).toBeCloseTo(devs[i]!, 0))
    expect(scoreScale(results)).toMatchObject({ found: 15, total: 15 })
    expect(scoreScale(results).meanAbsCents!).toBeCloseTo(10 / 3, 0)
  })

  it('separates legato notes without gaps by the pitch jump', () => {
    const segments = segmentNotes(playScale(expected.slice(0, 5), [0, 0, 0, 0, 0], { gap: 0 }))
    expect(segments).toHaveLength(5)
  })

  it('keeps vibrato inside one note', () => {
    const segments = segmentNotes(playScale([69], [3], { hold: 1.2, vibrato: 25 }))
    expect(segments).toHaveLength(1)
    expect(Math.abs(1200 * Math.log2(segments[0]!.medianHz / midiToHz(69)) - 3)).toBeLessThan(3)
  })

  it('survives a skipped note and a wrong extra note', () => {
    const played = [...expected.slice(0, 3), 70, ...expected.slice(4, 8)] // skip index 3, add B♭4
    const results = alignToScale(
      segmentNotes(
        playScale(
          played,
          played.map(() => 0),
        ),
      ),
      expected,
      440,
    )
    expect(results[3]!.cents).toBeNull()
    expect(results.slice(4, 8).every((r) => r.cents !== null)).toBe(true)
    expect(results[8]!.cents).toBeNull()
  })

  it('drops blips shorter than the minimum note length', () => {
    const trace: TraceSample[] = [
      { t: 0, hz: 440 },
      { t: 0.05, hz: 440 },
    ]
    expect(segmentNotes(trace)).toEqual([])
    expect(scoreScale([{ midi: 69, cents: null }]).meanAbsCents).toBeNull()
  })
})

describe('first-position fingering and heatmap', () => {
  it('maps notes to strings and fingers', () => {
    expect(firstPositionFingering(55)).toEqual({ string: 'G', finger: 0 })
    expect(firstPositionFingering(57)).toEqual({ string: 'G', finger: 1 })
    expect(firstPositionFingering(66)).toEqual({ string: 'D', finger: 2 }) // F♯4
    expect(firstPositionFingering(62)).toEqual({ string: 'D', finger: 0 }) // open D, not 4th on G
    expect(firstPositionFingering(81)).toEqual({ string: 'E', finger: 3 }) // A5
    expect(firstPositionFingering(83)).toEqual({ string: 'E', finger: 4 }) // B5
    expect(firstPositionFingering(84)).toBeNull()
    expect(firstPositionFingering(50)).toBeNull()
  })

  it('averages signed deviations per string and finger', () => {
    const cells = fingerHeatmap([
      { midi: 81, cents: -12 },
      { midi: 81, cents: -8 },
      { midi: 80, cents: -4 }, // G♯5: high 2nd finger on E
      { midi: 69, cents: 2 },
      { midi: 90, cents: 5 }, // out of first position: ignored
      { midi: 71, cents: null },
    ])
    const e3 = cells.find((c) => c.string === 'E' && c.finger === 3)!
    expect(e3.meanCents).toBeCloseTo(-10, 9)
    expect(e3.count).toBe(2)
    expect(cells.find((c) => c.string === 'E' && c.finger === 2)!.meanCents).toBe(-4)
    expect(cells.find((c) => c.string === 'A' && c.finger === 0)!.meanCents).toBe(2)
    expect(cells).toHaveLength(3)
  })
})
