import { unlockAudio } from './context'
import frameTapUrl from './frame-tap.worklet.js?url'

export interface MicSession {
  sampleRate: number
  stop: () => void
}

export type MicErrorKind = 'unsupported' | 'denied' | 'no-device' | 'failed'

export class MicError extends Error {
  readonly kind: MicErrorKind
  constructor(kind: MicErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

/** Samples between analysis frames; each frame's newest MIC_HOP samples are new audio. */
export const MIC_HOP = 1024

const loaded = new WeakSet<BaseAudioContext>()

/**
 * Opens the microphone with the browser's voice processing turned off (it distorts pitch)
 * and streams overlapping analysis frames from an AudioWorklet (FR-PL-01).
 */
export async function startMicFrames(
  /** `time`: AudioContext time at the centre of the frame (for scoring on the beat grid). */
  onFrame: (frame: Float32Array, sampleRate: number, time: number) => void,
  { frameSize = 2048, hop = MIC_HOP } = {},
): Promise<MicSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new MicError('unsupported', 'Microphone access is not available')
  }
  const ctx = await unlockAudio()
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
  } catch (e) {
    const name = (e as DOMException).name
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      throw new MicError('denied', 'Microphone permission denied')
    }
    if (name === 'NotFoundError') throw new MicError('no-device', 'No microphone found')
    throw new MicError('failed', String(e))
  }

  if (!loaded.has(ctx)) {
    await ctx.audioWorklet.addModule(frameTapUrl)
    loaded.add(ctx)
  }
  const source = ctx.createMediaStreamSource(stream)
  const tap = new AudioWorkletNode(ctx, 'frame-tap', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    processorOptions: { frameSize, hop },
  })
  // A silent path to the destination keeps the worklet running in every browser.
  const mute = ctx.createGain()
  mute.gain.value = 0
  source.connect(tap)
  tap.connect(mute)
  mute.connect(ctx.destination)
  tap.port.onmessage = (e: MessageEvent<{ frame: Float32Array; time: number }>) =>
    onFrame(e.data.frame, ctx.sampleRate, e.data.time - e.data.frame.length / 2 / ctx.sampleRate)

  return {
    sampleRate: ctx.sampleRate,
    stop: () => {
      tap.port.onmessage = null
      source.disconnect()
      tap.disconnect()
      mute.disconnect()
      stream.getTracks().forEach((t) => t.stop())
    },
  }
}
