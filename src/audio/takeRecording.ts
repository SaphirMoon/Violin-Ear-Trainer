/**
 * The recording of one Chạy gam take (FR-SC-11), kept in memory for the current take only and
 * never stored (project decision, as for Tự nghe). Times are on the AudioContext clock, the
 * same clock as the pitch frames, so every scored note can be found in the audio.
 */
export interface TakeRecording {
  samples: Float32Array
  sampleRate: number
  /** AudioContext time of the first sample. */
  startTime: number
}

/** Where a note was heard in the take (AudioContext seconds); null when it was missed. */
export interface NoteSpan {
  start: number
  end: number
}

/** Longest take kept: a slow two-octave run with pauses fits easily (about 35 MB at 48 kHz). */
export const MAX_TAKE_SECONDS = 180

/**
 * Collects the new samples of each microphone frame. `endTime` is the AudioContext time just
 * after the chunk's last sample; the chunks are contiguous, so only the first one's time matters.
 */
export class TakeRecorder {
  private chunks: Float32Array[] = []
  private length = 0
  private start: number | null = null
  private rate = 48000

  push(samples: Float32Array, sampleRate: number, endTime: number): void {
    if (this.start === null) this.start = endTime - samples.length / sampleRate
    this.rate = sampleRate
    const room = Math.round(MAX_TAKE_SECONDS * sampleRate) - this.length
    if (room <= 0) return
    const kept = samples.length > room ? samples.subarray(0, room) : samples
    this.chunks.push(kept)
    this.length += kept.length
  }

  /** The whole take, or null when nothing was recorded. */
  finish(): TakeRecording | null {
    if (this.start === null || this.length === 0) return null
    const samples = new Float32Array(this.length)
    let offset = 0
    for (const c of this.chunks) {
      samples.set(c, offset)
      offset += c.length
    }
    return { samples, sampleRate: this.rate, startTime: this.start }
  }
}

/** The samples between two AudioContext times, clamped to the recording. */
export function sliceTake(take: TakeRecording, from: number, to: number): Float32Array {
  const index = (t: number) =>
    Math.min(take.samples.length, Math.max(0, Math.round((t - take.startTime) * take.sampleRate)))
  const a = index(from)
  const b = index(to)
  return take.samples.slice(a, Math.max(a, b))
}

/** End of the recording on the AudioContext clock. */
export function takeEnd(take: TakeRecording): number {
  return take.startTime + take.samples.length / take.sampleRate
}

/** The note sounding at time `t`, or -1 between notes. */
export function spanIndexAt(spans: readonly (NoteSpan | null)[], t: number): number {
  return spans.findIndex((s) => s !== null && t >= s.start && t < s.end)
}
