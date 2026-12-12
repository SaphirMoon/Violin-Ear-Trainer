import { describe, expect, it } from 'vitest'
import { MAX_TAKE_SECONDS, TakeRecorder, sliceTake, spanIndexAt, takeEnd } from './takeRecording'

const RATE = 1000
const ramp = (from: number, n: number) => Float32Array.from({ length: n }, (_, i) => from + i)

describe('TakeRecorder (FR-SC-11)', () => {
  it('joins the chunks and dates the first sample on the AudioContext clock', () => {
    const rec = new TakeRecorder()
    rec.push(ramp(0, 100), RATE, 10.1) // samples 0–99 end at 10.1 s
    rec.push(ramp(100, 100), RATE, 10.2)
    const take = rec.finish()!
    expect(take.startTime).toBeCloseTo(10)
    expect(take.samples).toEqual(ramp(0, 200))
    expect(takeEnd(take)).toBeCloseTo(10.2)
  })

  it('is empty before any audio', () => {
    expect(new TakeRecorder().finish()).toBeNull()
  })

  it('keeps the start of a take that runs too long', () => {
    const rec = new TakeRecorder()
    const limit = MAX_TAKE_SECONDS * RATE
    for (let i = 0; i < 5; i++) rec.push(ramp(i * limit, limit / 2), RATE, (i + 1) * 90)
    const take = rec.finish()!
    expect(take.samples.length).toBe(limit)
    expect(take.samples[limit - 1]).toBe(limit + limit / 2 - 1)
  })
})

describe('sliceTake and spanIndexAt', () => {
  const take = { samples: ramp(0, 2000), sampleRate: RATE, startTime: 5 }

  it('cuts a note out by time and clamps to the recording', () => {
    expect(sliceTake(take, 5.5, 5.6)).toEqual(ramp(500, 100))
    expect(sliceTake(take, 4, 5.01)).toEqual(ramp(0, 10))
    expect(sliceTake(take, 6.99, 9)).toEqual(ramp(1990, 10))
    expect(sliceTake(take, 8, 9)).toHaveLength(0)
    expect(sliceTake(take, 5.6, 5.5)).toHaveLength(0)
  })

  it('finds the note sounding at a time, skipping missed notes', () => {
    const spans = [{ start: 1, end: 2 }, null, { start: 2.5, end: 3 }]
    expect(spanIndexAt(spans, 1.5)).toBe(0)
    expect(spanIndexAt(spans, 2)).toBe(-1)
    expect(spanIndexAt(spans, 2.7)).toBe(2)
    expect(spanIndexAt(spans, 0.5)).toBe(-1)
  })
})
