import { useCallback, useEffect, useRef, useState } from 'react'
import { getMasterBus, outputLatencyMs, unlockAudio } from '../../audio/context'
import { prepareForPlayback } from '../../audio/recording'
import { scheduleTones, type ScheduledSound, type ToneSpec } from '../../audio/synth'
import {
  sliceTake,
  spanIndexAt,
  takeEnd,
  type NoteSpan,
  type TakeRecording,
} from '../../audio/takeRecording'
import { midiToHz } from '../../theory/pitch'

/** What to hear for one note: your take, the in-tune note, one after the other, or both at once. */
export type NoteListenMode = 'mine' | 'reference' | 'alternate' | 'overlay'

/** The in-tune notes sit a little under the recording, so mistuning is heard as beats. */
const REFERENCE_DB = -6
/** Around a note: a little lead-in (the bow change) and tail. */
const NOTE_LEAD_S = 0.08
const NOTE_TAIL_S = 0.12
/** Short notes (fast tempo) get a reference long enough to judge. */
const MIN_REFERENCE_S = 0.9
const GAP_S = 0.35

const reference = (midi: number, a4Hz: number, offset: number, duration: number): ToneSpec => ({
  hz: midiToHz(midi, a4Hz),
  offset,
  duration,
  timbre: 'violin',
  gainDb: REFERENCE_DB,
  envelope: { attack: 0.03, release: 0.07 },
})

/**
 * FR-SC-11: replays the take just recorded, whole (with the note being heard highlighted, and
 * optionally the in-tune notes on top) or one note at a time next to the in-tune note.
 */
export function useTakePlayback() {
  const [playing, setPlaying] = useState<'all' | 'note' | null>(null)
  const [current, setCurrent] = useState<number | null>(null)
  const active = useRef<{
    source: AudioBufferSourceNode | null
    tones: ScheduledSound | null
    raf: number
  } | null>(null)

  const stop = useCallback(() => {
    const a = active.current
    active.current = null
    if (a) {
      try {
        a.source?.stop()
      } catch {
        // Already stopped.
      }
      a.tones?.cancel()
      cancelAnimationFrame(a.raf)
    }
    setPlaying(null)
    setCurrent(null)
  }, [])

  useEffect(() => stop, [stop])

  /** Starts the samples at `at` and the reference tones from `at`; follows until `end`. */
  const start = useCallback(
    async (
      kind: 'all' | 'note',
      samples: Float32Array | null,
      sampleRate: number,
      tones: readonly ToneSpec[],
      seconds: number,
      follow?: (elapsed: number) => void,
    ) => {
      const ctx = await unlockAudio()
      stop()
      const at = ctx.currentTime + 0.06
      let source: AudioBufferSourceNode | null = null
      if (samples && samples.length > 0) {
        const data = prepareForPlayback(samples, sampleRate)
        const buffer = ctx.createBuffer(1, data.length, sampleRate)
        buffer.copyToChannel(data, 0)
        source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(getMasterBus())
        source.start(at)
      }
      const scheduled = tones.length ? scheduleTones(ctx, getMasterBus(), tones, at) : null
      const heardDelay = outputLatencyMs() / 1000
      const tick = () => {
        const a = active.current
        if (!a) return
        const elapsed = ctx.currentTime - at - heardDelay
        if (elapsed > seconds + 0.1) {
          stop()
          return
        }
        follow?.(elapsed)
        a.raf = requestAnimationFrame(tick)
      }
      active.current = { source, tones: scheduled, raf: requestAnimationFrame(tick) }
      setPlaying(kind)
    },
    [stop],
  )

  /** The whole take; `withReference` adds each in-tune note where it was heard. */
  const playAll = useCallback(
    (
      take: TakeRecording,
      spans: readonly (NoteSpan | null)[],
      midis: readonly number[],
      a4Hz: number,
      withReference: boolean,
    ) => {
      const tones = withReference
        ? spans.flatMap((s, i) =>
            s ? [reference(midis[i]!, a4Hz, s.start - take.startTime, s.end - s.start)] : [],
          )
        : []
      let shown = -2
      return start(
        'all',
        take.samples,
        take.sampleRate,
        tones,
        takeEnd(take) - take.startTime,
        (elapsed) => {
          const index = spanIndexAt(spans, take.startTime + elapsed)
          if (index !== shown) {
            shown = index
            setCurrent(index < 0 ? null : index)
          }
        },
      )
    },
    [start],
  )

  /** One note of the take next to the in-tune note. */
  const playNote = useCallback(
    (take: TakeRecording, span: NoteSpan, midi: number, a4Hz: number, mode: NoteListenMode) => {
      const mine = sliceTake(take, span.start - NOTE_LEAD_S, span.end + NOTE_TAIL_S)
      const mineSeconds = mine.length / take.sampleRate
      const refSeconds = Math.max(MIN_REFERENCE_S, span.end - span.start)
      const plan: Record<NoteListenMode, { mine: boolean; ref: number | null; total: number }> = {
        mine: { mine: true, ref: null, total: mineSeconds },
        reference: { mine: false, ref: 0, total: refSeconds },
        alternate: {
          mine: true,
          ref: mineSeconds + GAP_S,
          total: mineSeconds + GAP_S + refSeconds,
        },
        overlay: { mine: true, ref: NOTE_LEAD_S, total: Math.max(mineSeconds, refSeconds) },
      }
      const p = plan[mode]
      const tones = p.ref === null ? [] : [reference(midi, a4Hz, p.ref, refSeconds)]
      return start('note', p.mine ? mine : null, take.sampleRate, tones, p.total)
    },
    [start],
  )

  /** Note `index` of the take; a note missing from the recording plays the in-tune note only. */
  const playNoteAt = useCallback(
    (
      take: TakeRecording,
      spans: readonly (NoteSpan | null)[],
      index: number,
      midis: readonly number[],
      a4Hz: number,
      mode: NoteListenMode,
    ) => {
      const span = spans[index] ?? null
      return playNote(
        take,
        span ?? { start: 0, end: 0 },
        midis[index]!,
        a4Hz,
        span ? mode : 'reference',
      )
    },
    [playNote],
  )

  return { playing, current, playAll, playNoteAt, stop }
}
