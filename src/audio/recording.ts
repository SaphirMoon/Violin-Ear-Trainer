/**
 * Short in-memory recordings for Play & Judge (FR-PL-06). Audio arrives as overlapping analysis
 * frames; the newest `hop` samples of each frame are contiguous, so keeping only those rebuilds
 * the signal. Nothing here is stored on disk (project decision).
 */
export interface AudioChunk {
  /** performance.now() when the chunk's last sample arrived. */
  at: number
  samples: Float32Array
}

/** The newest `hop` samples of an analysis frame, copied. */
export function newestSamples(frame: Float32Array, hop: number): Float32Array {
  return frame.slice(Math.max(0, frame.length - hop))
}

/**
 * Joins the chunks that end within [fromMs, toMs], capped at `maxSeconds` (keeping the start).
 */
export function sliceRecording(
  chunks: readonly AudioChunk[],
  fromMs: number,
  toMs: number,
  sampleRate: number,
  maxSeconds = 8,
): Float32Array {
  const picked = chunks.filter((c) => c.at >= fromMs && c.at <= toMs)
  const total = Math.min(
    picked.reduce((n, c) => n + c.samples.length, 0),
    Math.round(maxSeconds * sampleRate),
  )
  const out = new Float32Array(total)
  let offset = 0
  for (const c of picked) {
    if (offset >= total) break
    const take = Math.min(c.samples.length, total - offset)
    out.set(c.samples.subarray(0, take), offset)
    offset += take
  }
  return out
}

/** Scales so the loudest sample reaches `peak`, with short fades so playback never clicks. */
export function prepareForPlayback(
  samples: Float32Array,
  sampleRate: number,
  peak = 0.8,
): Float32Array<ArrayBuffer> {
  const out = new Float32Array(samples)
  let max = 0
  for (const s of out) max = Math.max(max, Math.abs(s))
  const gain = max > 0 ? peak / max : 0
  const fade = Math.min(Math.round(0.01 * sampleRate), out.length >> 1)
  for (let i = 0; i < out.length; i++) {
    const edge = Math.min(i, out.length - 1 - i)
    out[i] = out[i]! * gain * (edge < fade ? edge / fade : 1)
  }
  return out
}
