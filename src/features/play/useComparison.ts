import { useCallback, useEffect, useRef } from 'react'
import { getMasterBus, unlockAudio } from '../../audio/context'
import { prepareForPlayback } from '../../audio/recording'
import type { ToneSpec } from '../../audio/synth'

export type CompareMode = 'mine' | 'reference' | 'alternate' | 'overlay'

export interface Recording {
  samples: Float32Array
  sampleRate: number
}

const GAP_S = 0.4
const MIN_S = 1
const MAX_S = 4

/**
 * FR-PL-06: replay what the player bowed next to the in-tune note. Overlaying both makes any
 * mistuning audible as beats.
 */
export function useComparison(playTones: (tones: readonly ToneSpec[]) => Promise<unknown>) {
  const source = useRef<AudioBufferSourceNode | null>(null)

  const stopRecording = useCallback(() => {
    try {
      source.current?.stop()
    } catch {
      // Already stopped.
    }
    source.current = null
  }, [])

  useEffect(() => stopRecording, [stopRecording])

  const compare = useCallback(
    async (mode: CompareMode, recording: Recording | null, referenceHz: number) => {
      const ctx = await unlockAudio()
      stopRecording()
      const seconds = recording
        ? Math.min(MAX_S, Math.max(MIN_S, recording.samples.length / recording.sampleRate))
        : 1.5
      const start = ctx.currentTime + 0.06

      const playMine = (at: number) => {
        if (!recording || recording.samples.length === 0) return
        const data = prepareForPlayback(recording.samples, recording.sampleRate)
        const buffer = ctx.createBuffer(1, data.length, recording.sampleRate)
        buffer.copyToChannel(data, 0)
        const node = ctx.createBufferSource()
        node.buffer = buffer
        const gain = ctx.createGain()
        gain.gain.value = 0.9
        node.connect(gain)
        gain.connect(getMasterBus())
        node.start(at)
        source.current = node
      }
      const reference = (offset: number, gainDb = 0): ToneSpec => ({
        hz: referenceHz,
        duration: seconds,
        timbre: 'violin',
        offset,
        gainDb,
      })

      if (mode === 'mine') playMine(start)
      else if (mode === 'reference') void playTones([reference(0)])
      else if (mode === 'alternate') {
        playMine(start)
        void playTones([reference(seconds + GAP_S)])
      } else {
        playMine(start)
        void playTones([reference(0, -6)])
      }
    },
    [playTones, stopRecording],
  )

  return { compare, stop: stopRecording }
}
