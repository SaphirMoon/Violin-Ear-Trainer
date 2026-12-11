import { unlockAudio } from './context'
import frameTapUrl from './frame-tap.worklet.js?url'

export interface MicSession {
  sampleRate: number
  /** The device that was opened, and its name ('' when the browser gives none). */
  deviceId: string
  label: string
  /** The requested device could not be opened, so the system default is recording. */
  fallback: boolean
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

/** Raw input: the browser's voice processing (echo and noise cancelling, gain) bends pitch. */
const RAW_INPUT = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }

/** Errors meaning "this device is not available", where the default can be tried instead. */
const DEVICE_GONE = new Set(['OverconstrainedError', 'NotFoundError', 'NotReadableError'])

function micError(e: unknown): MicError {
  const name = (e as DOMException).name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new MicError('denied', 'Microphone permission denied')
  }
  if (name === 'NotFoundError') return new MicError('no-device', 'No microphone found')
  return new MicError('failed', String(e))
}

/**
 * Opens the requested microphone, or the system default when none is requested (FR-ST-07). A
 * requested device that is gone (unplugged, or given a new id) falls back to the default
 * instead of failing.
 */
export async function openMicStream(
  deviceId?: string,
): Promise<{ stream: MediaStream; fallback: boolean }> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new MicError('unsupported', 'Microphone access is not available')
  }
  const open = (audio: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ audio })
  if (deviceId) {
    try {
      return {
        stream: await open({ ...RAW_INPUT, deviceId: { exact: deviceId } }),
        fallback: false,
      }
    } catch (e) {
      if (!DEVICE_GONE.has((e as DOMException).name)) throw micError(e)
    }
  }
  try {
    return { stream: await open(RAW_INPUT), fallback: Boolean(deviceId) }
  } catch (e) {
    throw micError(e)
  }
}

/** The device a stream records from, and its name. */
export function streamDevice(stream: MediaStream): { deviceId: string; label: string } {
  const track = stream.getAudioTracks()[0]
  return { deviceId: track?.getSettings().deviceId ?? '', label: track?.label ?? '' }
}

/**
 * Opens the microphone with the browser's voice processing turned off (it distorts pitch)
 * and streams overlapping analysis frames from an AudioWorklet (FR-PL-01).
 */
export async function startMicFrames(
  /** `time`: AudioContext time at the centre of the frame (for scoring on the beat grid). */
  onFrame: (frame: Float32Array, sampleRate: number, time: number) => void,
  {
    frameSize = 2048,
    hop = MIC_HOP,
    /** A microphone picked in the settings; the system default when absent. */
    deviceId,
  }: { frameSize?: number; hop?: number; deviceId?: string } = {},
): Promise<MicSession> {
  const ctx = await unlockAudio()
  const { stream, fallback } = await openMicStream(deviceId)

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
    ...streamDevice(stream),
    fallback,
    stop: () => {
      tap.port.onmessage = null
      source.disconnect()
      tap.disconnect()
      mute.disconnect()
      stream.getTracks().forEach((t) => t.stop())
    },
  }
}
