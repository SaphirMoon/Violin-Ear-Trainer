import { useCallback, useEffect, useRef, useState } from 'react'
import { getMasterBus, outputLatencyMs, unlockAudio } from '../../audio/context'
import { playPianoNote, type SoundingNote } from '../../audio/piano'
import { scheduleTones } from '../../audio/synth'
import { midiToHz } from '../../theory/pitch'
import { quarterAt, secondsAt, type Score } from '../../import/score'

export interface PlayOptions {
  /** Quarter position to start from. */
  from: number
  /** Tempo factor: 1 = as written. */
  speed: number
  a4Hz: number
}

/** Seconds of notes scheduled ahead; more when the tab is hidden and timers slow down. */
const LOOKAHEAD = 0.4
const HIDDEN_LOOKAHEAD = 2.5
const TICK_MS = 50

/**
 * Plays a score (FR-LS-02): notes are scheduled a little ahead on the AudioContext clock, so a
 * long piano piece never creates all its sounds at once. Piano parts use the synthesized piano,
 * violin parts the app's violin. `position` (quarters) follows what is heard.
 */
export function useScorePlayer(score: Score | null) {
  const [playing, setPlaying] = useState(false)
  /** Position in quarters; updated every frame while playing (read it from a ref for drawing). */
  const position = useRef(0)
  const listeners = useRef(new Set<() => void>())
  /** Tracks that are not heard; changes apply to the notes not yet scheduled. */
  const muted = useRef(new Set<number>())
  const run = useRef<{ stop: () => void } | null>(null)

  const notify = useCallback(() => {
    for (const l of listeners.current) l()
  }, [])

  const subscribe = useCallback((listener: () => void) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  const halt = useCallback(() => {
    run.current?.stop()
    run.current = null
    setPlaying(false)
  }, [])

  const play = useCallback(
    async ({ from, speed, a4Hz }: PlayOptions) => {
      if (!score) return
      halt()
      const ctx = await unlockAudio()
      // A bus of its own, with a compressor so full piano chords do not clip.
      const bus = ctx.createGain()
      bus.gain.value = 0.9
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -14
      limiter.ratio.value = 6
      bus.connect(limiter)
      limiter.connect(getMasterBus())

      const { tempos, notes } = score
      const startCtx = ctx.currentTime + 0.12
      const startSec = secondsAt(tempos, from, speed)
      const timeOf = (q: number) => startCtx + secondsAt(tempos, q, speed) - startSec
      let next = notes.findIndex((n) => n.start >= from - 1e-6)
      if (next < 0) next = notes.length
      const sounding: SoundingNote[] = []

      const schedule = () => {
        const horizon = ctx.currentTime + (document.hidden ? HIDDEN_LOOKAHEAD : LOOKAHEAD)
        while (next < notes.length) {
          const n = notes[next]!
          const at = timeOf(n.start)
          if (at > horizon) break
          next++
          if (muted.current.has(n.track)) continue
          const duration = timeOf(n.start + n.duration) - at
          if (score.parts[score.tracks[n.track]!.part]!.violin) {
            const sound = scheduleTones(
              ctx,
              bus,
              [
                {
                  hz: midiToHz(n.midi, a4Hz),
                  duration: duration + 0.06,
                  timbre: 'violin',
                  gainDb: 20 * Math.log10(Math.max(0.1, n.velocity / 0.64)),
                  envelope: { attack: 0.03, release: 0.08 },
                },
              ],
              Math.max(at, ctx.currentTime),
            )
            sounding.push({ end: sound.endTime, cancel: sound.cancel })
          } else {
            sounding.push(
              playPianoNote(ctx, bus, {
                midi: n.midi,
                start: Math.max(at, ctx.currentTime),
                duration,
                velocity: n.velocity,
                a4Hz,
              }),
            )
          }
        }
        // Forget what has finished.
        const now = ctx.currentTime
        for (let k = sounding.length - 1; k >= 0; k--) {
          if (sounding[k]!.end < now) sounding.splice(k, 1)
        }
      }

      const heardDelay = outputLatencyMs() / 1000
      let raf = 0
      /** Moves the position to what is heard now; false once the piece is over. */
      const update = (): boolean => {
        const heard = ctx.currentTime - startCtx - heardDelay
        const q = heard < 0 ? from : quarterAt(tempos, startSec + heard, speed)
        if (q >= score.length) {
          position.current = 0
          notify()
          stop(false)
          return false
        }
        position.current = q
        notify()
        return true
      }
      // Frames draw smoothly; the timer keeps going when frames pause (a background tab).
      let lastFrame = performance.now()
      const follow = () => {
        lastFrame = performance.now()
        if (update()) raf = requestAnimationFrame(follow)
      }
      const tick = () => {
        schedule()
        if (performance.now() - lastFrame > 200) update()
      }

      schedule()
      const timer = window.setInterval(tick, TICK_MS)
      raf = requestAnimationFrame(follow)
      const stop = (fade = true) => {
        window.clearInterval(timer)
        cancelAnimationFrame(raf)
        if (fade) for (const s of sounding) s.cancel()
        // Let the last notes ring out before the bus goes.
        window.setTimeout(() => bus.disconnect(), fade ? 300 : 4000)
        if (run.current?.stop === stop) {
          run.current = null
          setPlaying(false)
        }
      }
      run.current = { stop }
      position.current = from
      setPlaying(true)
    },
    [score, halt, notify],
  )

  /** Moves the play position; playback continues from there when running. */
  const seek = useCallback(
    (q: number) => {
      position.current = Math.max(0, Math.min(q, score?.length ?? 0))
      notify()
    },
    [score, notify],
  )

  const setMuted = useCallback((tracks: ReadonlySet<number>) => {
    muted.current = new Set(tracks)
  }, [])

  // The page mounts a new player for each score, so only leaving needs a stop.
  useEffect(() => () => run.current?.stop(), [])

  return { playing, play, pause: halt, seek, position, subscribe, setMuted }
}
