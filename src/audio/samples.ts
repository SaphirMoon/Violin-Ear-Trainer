import { VIOLIN_SAMPLE_FILES } from './violinSamples'

/**
 * Real violin timbre (FR-AU-02, P1): recorded notes from the University of Iowa Musical
 * Instrument Samples, pre-flattened to exact equal-tempered pitch at A4 = 440 Hz by
 * scripts/build-violin-samples.mjs. A note is played from the nearest recording with
 * `playbackRate = hz / baseHz`, so pitch is exact to the cent.
 */
export interface ViolinSample {
  midi: number
  /** Pitch of the recording, Hz. */
  baseHz: number
  buffer: AudioBuffer
  /** Seamless loop region, seconds, for notes longer than the recording. */
  loopStart: number
  loopEnd: number
}

const midiHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

let samples: ViolinSample[] | null = null
let loading: Promise<boolean> | null = null

/** Loaded samples, or null while loading or when loading failed (synth violin is used then). */
export function violinSamples(): readonly ViolinSample[] | null {
  return samples
}

/**
 * Fetches and decodes the recordings once. Decoding uses an OfflineAudioContext so it can start
 * before the user's first gesture; AudioBuffers work in any context.
 */
export function loadViolinSamples(): Promise<boolean> {
  if (!loading) {
    loading = (async () => {
      try {
        const decoder = new OfflineAudioContext(1, 1, 44100)
        const base = `${import.meta.env.BASE_URL}samples/violin/`
        samples = await Promise.all(
          VIOLIN_SAMPLE_FILES.map(async (s) => {
            const res = await fetch(base + s.file)
            if (!res.ok) throw new Error(`${s.file}: ${res.status}`)
            const buffer = await decoder.decodeAudioData(await res.arrayBuffer())
            return {
              midi: s.midi,
              baseHz: midiHz(s.midi),
              buffer,
              loopStart: s.loopStart,
              loopEnd: s.loopEnd,
            }
          }),
        )
        return true
      } catch (e) {
        console.warn('Violin samples unavailable, using the synthesized violin.', e)
        loading = null
        return false
      }
    })()
  }
  return loading
}

/** The recording closest in pitch to `hz`, which needs the smallest pitch shift. */
export function nearestSample(list: readonly ViolinSample[], hz: number): ViolinSample {
  let best = list[0]!
  for (const s of list) {
    if (Math.abs(Math.log2(hz / s.baseHz)) < Math.abs(Math.log2(hz / best.baseHz))) best = s
  }
  return best
}
