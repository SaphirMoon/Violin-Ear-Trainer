import { midiToHz } from '../theory/pitch'

/**
 * A synthesized piano for listening to scores (FR-LS-02), made on the spot without samples:
 * two slightly detuned oscillators with a hammer-struck spectrum, a filter that closes as the
 * string rings, and a two-stage decay that is longer in the bass. Releasing the key damps it.
 */
export interface PianoNote {
  midi: number
  /** AudioContext time of the key press. */
  start: number
  /** Seconds the key is held. */
  duration: number
  /** 0–1. */
  velocity: number
  a4Hz: number
}

export interface SoundingNote {
  /** When the sound has died away. */
  end: number
  /** Fades it out now (stop or pause). */
  cancel: () => void
}

const HARMONICS = 18
const waves = new WeakMap<BaseAudioContext, PeriodicWave>()

/** Partials falling off like a struck string; the hammer at 1/8 of the string mutes the 8th. */
function pianoWave(ctx: BaseAudioContext): PeriodicWave {
  let wave = waves.get(ctx)
  if (!wave) {
    const real = new Float32Array(HARMONICS + 1)
    const imag = new Float32Array(HARMONICS + 1)
    for (let n = 1; n <= HARMONICS; n++) {
      imag[n] = (n % 8 === 0 ? 0.15 : 1) / n ** 1.35
    }
    wave = ctx.createPeriodicWave(real, imag)
    waves.set(ctx, wave)
  }
  return wave
}

/** Seconds for the ring to fall by about 63 %: about 2.6 s in the low bass, 0.3 s at the top. */
export function pianoDecay(midi: number): number {
  const height = Math.min(1, Math.max(0, (midi - 21) / 87))
  return 0.3 + 2.3 * (1 - height) ** 2
}

/** How long a damped note keeps sounding after the key is released. */
const RELEASE = 0.08

export function playPianoNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  note: PianoNote,
): SoundingNote {
  const hz = midiToHz(note.midi, note.a4Hz)
  const { start } = note
  const release = start + Math.max(0.05, note.duration)
  const decay = pianoDecay(note.midi)
  const peak = 0.22 * note.velocity ** 1.4

  const env = ctx.createGain()
  env.gain.setValueAtTime(0, start)
  env.gain.linearRampToValueAtTime(peak, start + 0.004)
  // Fast first drop, then the long ring.
  env.gain.setTargetAtTime(peak * 0.4, start + 0.004, decay * 0.18)
  env.gain.setTargetAtTime(0, start + 0.004 + decay * 0.35, decay)
  env.gain.cancelScheduledValues(release)
  env.gain.setTargetAtTime(0, release, RELEASE / 3)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.5
  const bright = Math.min(16000, hz * (3 + 9 * note.velocity))
  filter.frequency.setValueAtTime(bright, start)
  filter.frequency.setTargetAtTime(Math.min(16000, hz * 2.5), start + 0.01, decay * 0.5)
  filter.connect(env)
  env.connect(destination)

  const wave = pianoWave(ctx)
  const end = release + RELEASE * 2
  const oscillators = [-2.5, 2.5].map((cents) => {
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(wave)
    osc.frequency.value = hz
    osc.detune.value = cents
    osc.connect(filter)
    osc.start(start)
    osc.stop(end + 0.05)
    return osc
  })
  oscillators[0]!.onended = () => env.disconnect()

  return {
    end,
    cancel: () => {
      const now = ctx.currentTime
      env.gain.cancelScheduledValues(now)
      env.gain.setTargetAtTime(0, now, 0.02)
      for (const osc of oscillators) {
        try {
          osc.stop(now + 0.1)
        } catch {
          // Already stopped.
        }
      }
    },
  }
}
