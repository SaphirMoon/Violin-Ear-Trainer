import { COMPLEX_HARMONICS, TIMBRE_TRIM, VIOLIN_FILTERS, type Timbre } from './timbres'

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
  oscillator: OscillatorNode
  /** Last node of the timbre chain; connect it to an envelope gain. */
  output: AudioNode
}

/** Oscillator plus timbre shaping for one tone. The caller owns start/stop and the envelope. */
export function createVoice(ctx: BaseAudioContext, hz: number, timbre: Timbre): Voice {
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
  return { oscillator, output: trim }
}
