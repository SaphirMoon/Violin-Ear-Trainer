import { useCallback, useEffect, useRef, useState } from 'react'
import { getMasterBus, unlockAudio } from '../../audio/context'
import { scheduleTones, type ScheduledSound, type ToneSpec } from '../../audio/synth'

export interface PlayHandle {
  /** performance.now() time at which tone `index` starts sounding. */
  onsetAt: (index: number) => number
  /** Resolves when the last tone has finished (or immediately after cancel). */
  finished: Promise<void>
}

/** Plays tone sequences through the shared AudioContext; a new play cancels the previous one. */
export function useTonePlayer() {
  const current = useRef<{ sound: ScheduledSound; timer: number; resolve: () => void } | null>(null)
  const [playing, setPlaying] = useState(false)

  const stop = useCallback(() => {
    const c = current.current
    if (!c) return
    c.sound.cancel()
    window.clearTimeout(c.timer)
    c.resolve()
    current.current = null
    setPlaying(false)
  }, [])

  const play = useCallback(
    async (tones: readonly ToneSpec[]): Promise<PlayHandle> => {
      const ctx = await unlockAudio()
      stop()
      const startTime = ctx.currentTime + 0.06
      const nowPerf = performance.now()
      const sound = scheduleTones(ctx, getMasterBus(), tones, startTime)
      const toPerf = (t: number) => nowPerf + (t - ctx.currentTime) * 1000
      let resolve!: () => void
      const finished = new Promise<void>((r) => (resolve = r))
      const timer = window.setTimeout(
        () => {
          current.current = null
          setPlaying(false)
          resolve()
        },
        Math.max(0, toPerf(sound.endTime) - performance.now()),
      )
      current.current = { sound, timer, resolve }
      setPlaying(true)
      return { onsetAt: (i) => toPerf(startTime + (tones[i]?.offset ?? 0)), finished }
    },
    [stop],
  )

  useEffect(() => stop, [stop])

  return { play, stop, playing }
}
