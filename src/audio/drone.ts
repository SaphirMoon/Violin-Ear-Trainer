import { dbToGain } from './envelope'
import type { Timbre } from './timbres'
import { createVoice } from './voice'

const FADE_S = 0.35

interface DroneVoice {
  oscillator: OscillatorNode
  gain: GainNode
}

/**
 * Continuous reference tone(s) (FR-AU-03): one note or a stack such as G+D.
 * Notes change with a short crossfade so there is never a click.
 */
export class Drone {
  private voices: DroneVoice[] = []
  private readonly ctx: BaseAudioContext
  private readonly bus: GainNode

  constructor(ctx: BaseAudioContext, destination: AudioNode, gainDb = -6) {
    this.ctx = ctx
    this.bus = ctx.createGain()
    this.bus.gain.value = dbToGain(gainDb)
    this.bus.connect(destination)
  }

  get playing(): boolean {
    return this.voices.length > 0
  }

  get frequencies(): number[] {
    return this.voices.map((v) => v.oscillator.frequency.value)
  }

  /** Starts (or replaces) the drone with the given frequencies. */
  play(frequencies: readonly number[], timbre: Timbre, at: number = this.ctx.currentTime): void {
    this.fadeOut(at)
    // Equal loudness for stacked notes.
    const level = 1 / Math.max(1, Math.sqrt(frequencies.length))
    this.voices = frequencies.map((hz) => {
      const { oscillator, output } = createVoice(this.ctx, hz, timbre)
      const gain = this.ctx.createGain()
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(level, at + FADE_S)
      output.connect(gain)
      gain.connect(this.bus)
      oscillator.start(at)
      return { oscillator, gain }
    })
  }

  /**
   * Glides the sounding voices to new frequencies without restarting them (used by the slider
   * exercise, FR-IN-05). Extra frequencies beyond the voice count are ignored.
   */
  retune(frequencies: readonly number[], at: number = this.ctx.currentTime): void {
    this.voices.forEach((v, i) => {
      const hz = frequencies[i]
      if (hz !== undefined) v.oscillator.frequency.setTargetAtTime(hz, at, 0.015)
    })
  }

  setVolumeDb(db: number, at: number = this.ctx.currentTime): void {
    this.bus.gain.setTargetAtTime(dbToGain(db), at, 0.05)
  }

  /** Fades out and stops all voices. */
  stop(at: number = this.ctx.currentTime): void {
    this.fadeOut(at)
  }

  private fadeOut(at: number): void {
    for (const { oscillator, gain } of this.voices) {
      gain.gain.cancelScheduledValues(at)
      gain.gain.setValueAtTime(gain.gain.value, at)
      gain.gain.linearRampToValueAtTime(0, at + FADE_S)
      oscillator.stop(at + FADE_S + 0.02)
    }
    this.voices = []
  }
}
