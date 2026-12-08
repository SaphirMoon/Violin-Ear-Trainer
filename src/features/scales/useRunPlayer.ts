import { useCallback, useEffect, useRef, useState } from 'react'
import { getMasterBus, outputLatencyMs, unlockAudio } from '../../audio/context'
import { scheduleClicks, type ScheduledClicks } from '../../audio/metronome'
import { scheduleTones, type ScheduledSound, type ToneSpec } from '../../audio/synth'
import { midiToHz } from '../../theory/pitch'
import { noteIndexAt, type Timeline } from '../../training/rhythm'

export interface PlayRequest {
  timeline: Timeline
  midis: readonly number[]
  a4Hz: number
  /** Play the model notes (violin). */
  model: boolean
  /** Which clicks to play: all beats, only the count-in, or none. */
  clicks: 'all' | 'countIn' | 'none'
  /** Highlight the note being played. Default true. */
  follow?: boolean
  /** Keep going after the timeline (Tự kéo); stop() ends it. */
  open?: boolean
}

export interface Playback {
  ctx: AudioContext
  /** AudioContext time of timeline t = 0. */
  startTime: number
  /** Resolves when the run has finished or was stopped (true = finished on its own). */
  finished: Promise<boolean>
}

/** Model tones of a run: legato violin notes, each overlapping the next by a few ms. */
export function runTones(timeline: Timeline, midis: readonly number[], a4Hz: number): ToneSpec[] {
  return timeline.notes.map((n, i) => ({
    hz: midiToHz(midis[i]!, a4Hz),
    offset: n.start,
    duration: n.duration + 0.04,
    timbre: 'violin',
    envelope: { attack: 0.03, release: 0.07 },
  }))
}

/**
 * Plays a run on the AudioContext clock (FR-SC-04): everything is scheduled up front, and the
 * note being heard is followed with requestAnimationFrame for the score highlight.
 */
export function useRunPlayer() {
  const [current, setCurrent] = useState<number | null>(null)
  const [active, setActive] = useState(false)
  const run = useRef<{
    sound: ScheduledSound | null
    clicks: ScheduledClicks | null
    raf: number
    resolve: (done: boolean) => void
  } | null>(null)

  const stop = useCallback((done = false) => {
    const r = run.current
    if (!r) return
    run.current = null
    r.sound?.cancel()
    r.clicks?.cancel()
    cancelAnimationFrame(r.raf)
    setCurrent(null)
    setActive(false)
    r.resolve(done)
  }, [])

  const play = useCallback(
    async (req: PlayRequest): Promise<Playback> => {
      const ctx = await unlockAudio()
      stop()
      const { timeline } = req
      const startTime = ctx.currentTime + 0.12
      const bus = getMasterBus()
      const sound = req.model
        ? scheduleTones(ctx, bus, runTones(timeline, req.midis, req.a4Hz), startTime)
        : null
      const clickList =
        req.clicks === 'all'
          ? timeline.clicks
          : req.clicks === 'countIn'
            ? timeline.clicks.filter((c) => c.countIn)
            : []
      const clicks = clickList.length ? scheduleClicks(ctx, bus, clickList, startTime) : null
      let resolve!: (done: boolean) => void
      const finished = new Promise<boolean>((r) => (resolve = r))
      // What the listener hears lags the context clock by the output latency.
      const heardDelay = outputLatencyMs() / 1000
      const follow = req.follow ?? true

      let shown = -1
      const tick = () => {
        const r = run.current
        if (!r) return
        const t = ctx.currentTime - startTime - heardDelay
        if (follow) {
          const index = noteIndexAt(timeline, t)
          if (index !== shown) {
            shown = index
            setCurrent(index < 0 ? null : index)
          }
        }
        if (!req.open && t > timeline.total + 0.05) {
          stop(true)
          return
        }
        r.raf = requestAnimationFrame(tick)
      }
      run.current = { sound, clicks, raf: requestAnimationFrame(tick), resolve }
      setActive(true)
      return { ctx, startTime, finished }
    },
    [stop],
  )

  useEffect(() => () => stop(), [stop])

  return { play, stop, current, active }
}
