import { useCallback, useEffect, useRef, useState } from 'react'
import { PitchTracker, type PitchFrame } from '../../audio/detector'
import { MicError, startMicFrames, type MicErrorKind, type MicSession } from '../../audio/mic'

export type MicStatus = 'idle' | 'starting' | 'listening' | MicErrorKind

export interface PitchSample extends PitchFrame {
  /** performance.now() when the frame arrived. */
  at: number
}

/**
 * Microphone pitch tracking for the tuner and Play & Judge. `onSample` receives every frame
 * (~47 per second); `latest` is refreshed once per animation frame for rendering.
 */
export function useMicPitch(onSample?: (s: PitchSample) => void) {
  const [status, setStatus] = useState<MicStatus>('idle')
  const [latest, setLatest] = useState<PitchSample | null>(null)
  const session = useRef<MicSession | null>(null)
  const tracker = useRef<PitchTracker | null>(null)
  const pending = useRef<PitchSample | null>(null)
  const raf = useRef(0)
  const listener = useRef(onSample)
  useEffect(() => {
    listener.current = onSample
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
      session.current = await startMicFrames((frame, sampleRate) => {
        tracker.current ??= new PitchTracker({ sampleRate, frameSize: frame.length })
        const sample: PitchSample = { ...tracker.current.process(frame), at: performance.now() }
        listener.current?.(sample)
        pending.current = sample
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

  return { status, latest, start, stop, setRange }
}

export const MIC_STATUS_MESSAGES: Partial<Record<MicStatus, string>> = {
  denied:
    'Trình duyệt đang chặn micro. Mở quyền micro cho trang này (biểu tượng ổ khoá trên thanh địa chỉ) rồi thử lại.',
  'no-device': 'Không tìm thấy micro. Cắm micro hoặc kiểm tra cài đặt âm thanh của máy.',
  unsupported:
    'Trình duyệt này không cho dùng micro. Hãy mở app bằng Chrome, Edge hoặc Firefox mới.',
  failed: 'Không mở được micro. Thử tải lại trang.',
}
