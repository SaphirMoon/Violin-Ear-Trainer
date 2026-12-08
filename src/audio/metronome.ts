/**
 * Metronome clicks (FR-SC-05, FR-SC-07): a short pitched tick per beat, higher and louder on
 * the first beat of the bar. Scheduled up front on the AudioContext clock.
 */
export interface ClickSpec {
  /** Seconds after `startTime`. */
  time: number
  accent: boolean
}

export interface ScheduledClicks {
  cancel: () => void
}

const CLICK_SECONDS = 0.035

export function scheduleClicks(
  ctx: BaseAudioContext,
  destination: AudioNode,
  clicks: readonly ClickSpec[],
  startTime: number,
  { gain = 0.35 } = {},
): ScheduledClicks {
  const nodes: { osc: OscillatorNode; env: GainNode }[] = []
  for (const click of clicks) {
    const t = startTime + click.time
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = click.accent ? 2000 : 1400
    const env = ctx.createGain()
    const peak = click.accent ? gain : gain * 0.6
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(peak, t + 0.002)
    env.gain.exponentialRampToValueAtTime(0.001, t + CLICK_SECONDS)
    env.gain.linearRampToValueAtTime(0, t + CLICK_SECONDS + 0.005)
    osc.connect(env)
    env.connect(destination)
    osc.start(t)
    osc.stop(t + CLICK_SECONDS + 0.01)
    nodes.push({ osc, env })
  }
  return {
    cancel: () => {
      const now = ctx.currentTime
      for (const { osc, env } of nodes) {
        env.gain.cancelScheduledValues(now)
        env.gain.setValueAtTime(0, now)
        try {
          osc.stop(now)
        } catch {
          // Already stopped.
        }
        osc.disconnect()
      }
    },
  }
}
