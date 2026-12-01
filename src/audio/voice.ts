import { nearestSample, violinSamples } from './samples'
import {
  COMPLEX_HARMONICS,
  TIMBRE_TRIM,
  VIOLIN_FILTERS,
  VIOLIN_SAMPLE_TRIM,
  type Timbre,
} from './timbres'

const waveCache = new WeakMap<BaseAudioContext, PeriodicWave>()

function complexWave(ctx: BaseAudioContext): PeriodicWave {
  let wave = waveCache.get(ctx)
  if (!wave) {
    const real = new Float32Array(COMPLEX_HARMONICS.length + 1)
    const imag = new Float32Array(COMPLEX_HARMONICS.length + 1)
    COMPLEX_HARMONICS.forEach((amp, i) => {
      imag[i + 1] = amp
    })
    wave = ctx.createPeriodicWave(real, imag)
    waveCache.set(ctx, wave)
  }
  return wave
}

export interface Voice {
  /** Start/stop this node; the caller owns scheduling and the envelope. */
  source: AudioScheduledSourceNode
  /** Pitch control: oscillator frequency (Hz) or sample playback rate. */
  pitch: AudioParam
  /** Value for `pitch` that sounds `hz`. */
  valueFor: (hz: number) => number
  /** Frequency sounded by a `pitch` value. */
  hzOf: (value: number) => number
  /** Last node of the timbre chain; connect it to an envelope gain. */
  output: AudioNode
}

function sampleVoice(ctx: BaseAudioContext, hz: number): Voice | null {
  const list = violinSamples()
  if (!list?.length) return null
  const s = nearestSample(list, hz)
  const source = ctx.createBufferSource()
  source.buffer = s.buffer
  source.loop = true
  source.loopStart = s.loopStart
  source.loopEnd = s.loopEnd
  source.playbackRate.value = hz / s.baseHz
  const trim = ctx.createGain()
  trim.gain.value = VIOLIN_SAMPLE_TRIM
  source.connect(trim)
  return {
    source,
    pitch: source.playbackRate,
    valueFor: (f) => f / s.baseHz,
    hzOf: (v) => v * s.baseHz,
    output: trim,
  }
}

/**
 * One tone of the given timbre. Violin uses the recorded samples once loaded and falls back to
 * the filtered-sawtooth synth before that (or offline before the first visit cached them).
 */
export function createVoice(ctx: BaseAudioContext, hz: number, timbre: Timbre): Voice {
  if (timbre === 'violin') {
    const recorded = sampleVoice(ctx, hz)
    if (recorded) return recorded
  }
  const oscillator = ctx.createOscillator()
  oscillator.frequency.value = hz
  if (timbre === 'sine') oscillator.type = 'sine'
  else if (timbre === 'complex') oscillator.setPeriodicWave(complexWave(ctx))
  else oscillator.type = 'sawtooth'

  let output: AudioNode = oscillator
  if (timbre === 'violin') {
    for (const spec of VIOLIN_FILTERS) {
      const f = ctx.createBiquadFilter()
      f.type = spec.type
      f.frequency.value = spec.frequency
      f.Q.value = spec.Q
      if (spec.gain !== undefined) f.gain.value = spec.gain
      output.connect(f)
      output = f
    }
  }
  const trim = ctx.createGain()
  trim.gain.value = TIMBRE_TRIM[timbre]
  output.connect(trim)
  return {
    source: oscillator,
    pitch: oscillator.frequency,
    valueFor: (f) => f,
    hzOf: (v) => v,
    output: trim,
  }
}
