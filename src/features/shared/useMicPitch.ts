import { useCallback, useEffect, useRef, useState } from 'react'
import { PitchTracker, type PitchFrame } from '../../audio/detector'
import {
  MIC_HOP,
  MicError,
  startMicFrames,
  type MicErrorKind,
  type MicSession,
} from '../../audio/mic'
import { getMicChoice, micToOpen, noteOpenedMic } from '../../audio/micDevice'
import { newestSamples, type AudioChunk } from '../../audio/recording'

export type MicStatus = 'idle' | 'starting' | 'listening' | MicErrorKind

export interface PitchSample extends PitchFrame {
  /** performance.now() when the frame arrived. */
  at: number
  /** AudioContext time at the centre of the analysed frame. */
  ctxTime: number
}

/**
 * Microphone pitch tracking for the tuner and Play & Judge. `onSample` receives every frame
 * (~47 per second); `latest` is refreshed once per animation frame for rendering.
 */
export function useMicPitch(
  onSample?: (s: PitchSample) => void,
  /** Raw audio: the new samples of each frame (FR-PL-06 recordings). */
  onAudio?: (
    chunk: AudioChunk,
    sampleRate: number,
    /** AudioContext time just after the chunk's last sample. */
    endTime: number,
  ) => void,
) {
  const [status, setStatus] = useState<MicStatus>('idle')
  const [latest, setLatest] = useState<PitchSample | null>(null)
  /** The microphone recording now, and whether it replaced a picked one that is missing. */
  const [device, setDevice] = useState<{ label: string; missing: string | null } | null>(null)
  const session = useRef<MicSession | null>(null)
  const tracker = useRef<PitchTracker | null>(null)
  const pending = useRef<PitchSample | null>(null)
  const raf = useRef(0)
  const listener = useRef(onSample)
  const audioListener = useRef(onAudio)
  useEffect(() => {
    listener.current = onSample
    audioListener.current = onAudio
  })

  const stop = useCallback(() => {
    session.current?.stop()
    session.current = null
    cancelAnimationFrame(raf.current)
    setStatus('idle')
    setLatest(null)
  }, [])

  /** Opens the microphone; resolves false if it could not be opened. */
  const start = useCallback(async (): Promise<boolean> => {
    if (session.current) return true
    setStatus('starting')
    try {
      const deviceId = await micToOpen()
      const opened = await startMicFrames(
        (frame, sampleRate, ctxTime) => {
          tracker.current ??= new PitchTracker({ sampleRate, frameSize: frame.length })
          const at = performance.now()
          audioListener.current?.(
            { at, samples: newestSamples(frame, MIC_HOP) },
            sampleRate,
            ctxTime + frame.length / 2 / sampleRate,
          )
          const sample: PitchSample = { ...tracker.current.process(frame), at, ctxTime }
          listener.current?.(sample)
          pending.current = sample
        },
        { deviceId },
      )
      session.current = opened
      noteOpenedMic(opened)
      setDevice({
        label: opened.label,
        missing: opened.fallback ? getMicChoice()?.label || 'đã chọn' : null,
      })
      setStatus('listening')
      const tick = () => {
        if (pending.current) {
          setLatest(pending.current)
          pending.current = null
        }
        raf.current = requestAnimationFrame(tick)
      }
      raf.current = requestAnimationFrame(tick)
      return true
    } catch (e) {
      session.current = null
      setStatus(e instanceof MicError ? e.kind : 'failed')
      return false
    }
  }, [])

  /** Narrows detection around a target, e.g. ±150 cents (reduces octave errors and drone leakage). */
  const setRange = useCallback((minHz: number, maxHz: number) => {
    tracker.current?.setRange(minHz, maxHz)
  }, [])

  useEffect(() => stop, [stop])

  const notice = device?.missing ? micMissingNotice(device.missing) : null
  return { status, latest, start, stop, setRange, device, notice }
}

/** Shown while the default microphone stands in for a picked one that could not be opened. */
export function micMissingNotice(label: string): string {
  return `Không mở được micro “${label}” nên đang dùng micro mặc định. Cắm lại micro hoặc chọn micro khác trong Cài đặt.`
}

export const MIC_STATUS_MESSAGES: Partial<Record<MicStatus, string>> = {
  denied:
    'Trình duyệt đang chặn micro. Mở quyền micro cho trang này (biểu tượng ổ khoá trên thanh địa chỉ) rồi thử lại.',
  'no-device': 'Không tìm thấy micro. Cắm micro hoặc kiểm tra cài đặt âm thanh của máy.',
  unsupported:
    'Trình duyệt này không cho dùng micro. Hãy mở app bằng Chrome, Edge hoặc Firefox mới.',
  failed: 'Không mở được micro. Thử tải lại trang.',
}
