import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getMasterBus, unlockAudio } from '../../audio/context'
import { Drone } from '../../audio/drone'
import type { Timbre } from '../../audio/timbres'

/** A drone tied to the component's lifetime: stops when the page unmounts. */
export function useDrone(gainDb = -8) {
  const drone = useRef<Drone | null>(null)
  const notes = useRef('')
  const [playing, setPlaying] = useState(false)

  /** Plays the given notes; returns true if the drone (re)started, false if it was already on them. */
  const play = useCallback(
    async (frequencies: number[], timbre: Timbre): Promise<boolean> => {
      const ctx = await unlockAudio()
      drone.current ??= new Drone(ctx, getMasterBus(), gainDb)
      const key = `${timbre}:${frequencies.map((f) => f.toFixed(4)).join(',')}`
      if (drone.current.playing && key === notes.current) return false
      drone.current.play(frequencies, timbre)
      notes.current = key
      setPlaying(true)
      return true
    },
    [gainDb],
  )

  /** Glides the playing notes to new frequencies (no restart, no click). */
  const retune = useCallback((frequencies: number[]) => {
    drone.current?.retune(frequencies)
  }, [])

  const stop = useCallback(() => {
    drone.current?.stop()
    notes.current = ''
    setPlaying(false)
  }, [])

  useEffect(() => stop, [stop])

  return useMemo(() => ({ play, retune, stop, playing }), [play, retune, stop, playing])
}
