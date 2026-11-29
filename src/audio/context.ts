/**
 * The app's single AudioContext. Browsers only let audio start after a user gesture,
 * so callers run `unlockAudio()` from a click or key handler before playing.
 */
let ctx: AudioContext | null = null
let master: GainNode | null = null

export function getAudioContext(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' })
    master = ctx.createGain()
    master.gain.value = 0.9
    master.connect(ctx.destination)
  }
  return ctx
}

/** Output bus every sound connects to. */
export function getMasterBus(): GainNode {
  getAudioContext()
  return master!
}

export async function unlockAudio(): Promise<AudioContext> {
  const c = getAudioContext()
  if (c.state === 'suspended') await c.resume()
  return c
}

/** Reported output latency in ms (0 when the browser does not expose it). */
export function outputLatencyMs(): number {
  const c = getAudioContext()
  return Math.round(((c.outputLatency || 0) + (c.baseLatency || 0)) * 1000)
}
