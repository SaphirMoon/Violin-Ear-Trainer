import { describe, expect, it } from 'vitest'
import { newestSamples, prepareForPlayback, sliceRecording, type AudioChunk } from './recording'

const SR = 1000

describe('newestSamples', () => {
  it('copies the last hop samples of a frame', () => {
    const frame = Float32Array.from({ length: 8 }, (_, i) => i)
    const tail = newestSamples(frame, 3)
    expect([...tail]).toEqual([5, 6, 7])
    frame[7] = 99
    expect(tail[2]).toBe(7) // a copy, not a view
    expect([...newestSamples(frame, 20)]).toHaveLength(8)
  })
})

describe('sliceRecording', () => {
  const chunks: AudioChunk[] = Array.from({ length: 10 }, (_, i) => ({
    at: i * 100,
    samples: new Float32Array(100).fill(i),
  }))

  it('joins the chunks inside the window in order', () => {
    const out = sliceRecording(chunks, 200, 400, SR)
    expect(out).toHaveLength(300)
    expect([out[0], out[150], out[299]]).toEqual([2, 3, 4])
  })

  it('caps the length and keeps the start', () => {
    const out = sliceRecording(chunks, 0, 900, SR, 0.25)
    expect(out).toHaveLength(250)
    expect(out[249]).toBe(2)
  })

  it('returns an empty recording when nothing matches', () => {
    expect(sliceRecording(chunks, 5000, 6000, SR)).toHaveLength(0)
  })
})

describe('prepareForPlayback', () => {
  it('normalises to the peak and fades the edges', () => {
    const quiet = new Float32Array(200).fill(0.1)
    const out = prepareForPlayback(quiet, SR, 0.8)
    expect(out[100]).toBeCloseTo(0.8, 6)
    expect(out[0]).toBe(0)
    expect(out[199]).toBe(0)
    expect(quiet[100]).toBeCloseTo(0.1, 6) // input untouched
  })

  it('leaves silence silent', () => {
    expect([...prepareForPlayback(new Float32Array(10), SR)].every((x) => x === 0)).toBe(true)
  })
})
