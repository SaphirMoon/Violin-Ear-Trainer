import { DEFAULT_ENVELOPE, dbToGain, envelopePoints, type EnvelopeShape } from './envelope'
import type { Timbre } from './timbres'
import { createVoice } from './voice'

export interface ToneSpec {
  hz: number
  /** Total length including release, in seconds. */
  duration: number
  timbre: Timbre
  /** Offset from the sequence start, in seconds. */
  offset?: number
  /** Level change in dB (0 = nominal). */
  gainDb?: number
  envelope?: EnvelopeShape
}

export interface ScheduledSound {
  /** AudioContext time when the last tone has finished. */
  endTime: number
  /** Fades out and stops everything still sounding. */
  cancel: () => void
}

/**
 * Schedules tones on `ctx` starting at `startTime` (FR-AU-01, FR-AU-02).
 * Works with both AudioContext and OfflineAudioContext.
 */
export function scheduleTones(
  ctx: BaseAudioContext,
  destination: AudioNode,
  tones: readonly ToneSpec[],
  startTime: number = ctx.currentTime + 0.05,
): ScheduledSound {
  const running: { osc: OscillatorNode; env: GainNode }[] = []
  let endTime = startTime

  for (const tone of tones) {
    const start = startTime + (tone.offset ?? 0)
    const end = start + tone.duration
    endTime = Math.max(endTime, end)

    const { oscillator, output } = createVoice(ctx, tone.hz, tone.timbre)
    const env = ctx.createGain()
    env.gain.value = 0
    const points = envelopePoints(
      start,
      tone.duration,
      dbToGain(tone.gainDb ?? 0),
      tone.envelope ?? DEFAULT_ENVELOPE,
    )
    env.gain.setValueAtTime(0, points[0]!.time)
    for (const p of points.slice(1)) env.gain.linearRampToValueAtTime(p.value, p.time)

    output.connect(env)
    env.connect(destination)
    oscillator.start(start)
    oscillator.stop(end + 0.02)
    running.push({ osc: oscillator, env })
  }

  const cancel = () => {
    const now = ctx.currentTime
    for (const { osc, env } of running) {
      env.gain.cancelScheduledValues(now)
      env.gain.setValueAtTime(env.gain.value, now)
      env.gain.linearRampToValueAtTime(0, now + 0.03)
      try {
        osc.stop(now + 0.05)
      } catch {
        // Already stopped.
      }
    }
  }

  return { endTime, cancel }
}

/** Two tones separated by a gap (FR-DI-01: 600 ms tones, 400 ms apart). */
export function tonePair(
  firstHz: number,
  secondHz: number,
  timbre: Timbre,
  { toneMs = 600, gapMs = 400, gainDb = [0, 0] as [number, number] } = {},
): ToneSpec[] {
  const duration = toneMs / 1000
  return [
    { hz: firstHz, duration, timbre, offset: 0, gainDb: gainDb[0] },
    { hz: secondHz, duration, timbre, offset: duration + gapMs / 1000, gainDb: gainDb[1] },
  ]
}
