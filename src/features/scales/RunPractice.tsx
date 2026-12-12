import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Headphones, Mic, Play, Square, TriangleAlert, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { getMasterBus, outputLatencyMs, unlockAudio } from '../../audio/context'
import { scheduleTones } from '../../audio/synth'
import { TakeRecorder, type NoteSpan, type TakeRecording } from '../../audio/takeRecording'
import { useSettings } from '../../app/settingsStore'
import { getDatabase } from '../../db/db'
import { addScaleRun, recentScaleRuns } from '../../db/repo'
import type { ScaleRunRecord } from '../../db/schema'
import { describeSignature, type Fifths } from '../../theory/keySignature'
import type { ScoreEvent } from '../../theory/notation'
import { formatNote, spellMidi } from '../../theory/notes'
import { hzFromCents, midiToHz } from '../../theory/pitch'
import type { Meter, RunNote } from '../../theory/scales'
import {
  gridLatencySeconds,
  gridMeasure,
  heardTestTone,
  type TimedPitch,
} from '../../training/gridScore'
import type { TraceSample } from '../../training/heldNote'
import { buildTimeline, type Timeline } from '../../training/rhythm'
import { segmentNotes } from '../../training/scale'
import {
  alignRun,
  alignRunSegments,
  scoreMeasured,
  summarizeRun,
  type RunNoteResult,
  type RunSummary,
} from '../../training/scaleScore'
import { Surface } from '../../ui/Surface'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'
import { getLeakCheck, setLeakCheck } from './leakState'
import { describeResult, type NoteState } from './noteStates'
import { RunHistory } from './RunHistory'
import { RunResult } from './RunResult'
import { ScoreView } from './ScoreView'
import { TakePlayback } from './TakePlayback'
import { useRunPlayer } from './useRunPlayer'
import { useTakePlayback } from './useTakePlayback'

type Phase = 'idle' | 'listen' | 'check' | 'along' | 'self'
export type Accompaniment = 'full' | 'click'

/** Test tone for the leak check: D5 + 50 cents, between two notes of every run. */
const TEST_TONE_MIDI = 74.5
const TEST_TONE_SECONDS = 0.9

/** What is practised: a scale or arpeggio of Chạy gam, or a typed piece (FR-SC-12). */
export interface PracticeRun {
  /** Where its takes are stored: the run's tonic and pattern, or PIECE_TONIC and the piece id. */
  tonic: string
  pattern: string
  title: string
  /** The notes to play, in order. */
  notes: readonly RunNote[]
  /** Notes and rests as written. */
  events: readonly ScoreEvent[]
  meter: Meter
  keySignature: Fifths
  /** Notes on the beat grid at the chosen tempo. */
  timeline: Timeline
}

interface Take {
  /** Run the take belongs to (`tonic:pattern`). */
  runKey: string
  results: RunNoteResult[]
  summary: RunSummary
  previous: ScaleRunRecord | null
  /** The take's audio and where each note is in it (FR-SC-11); memory only, never saved. */
  recording: TakeRecording | null
  spans: (NoteSpan | null)[]
}

/**
 * Sheet music, Nghe mẫu, Kéo cùng and Tự kéo with per-note scoring, listening back and the
 * latest takes (FR-SC-03…06, 08, 09, 11), for a scale run or a typed piece.
 */
export function RunPractice({
  run,
  bpm,
  notesPerBeat,
  click,
  accompaniment,
  onBusyChange,
}: {
  run: PracticeRun
  bpm: number
  notesPerBeat: 1 | 2
  click: boolean
  accompaniment: Accompaniment
  onBusyChange?: (busy: boolean) => void
}) {
  const {
    noteNaming,
    a4Hz,
    inTuneToleranceCents,
    outputLatencyMs: calibratedLatencyMs,
  } = useSettings((s) => s.settings)
  const { tonic, pattern, timeline, meter } = run
  const runKey = `${tonic}:${pattern}`
  const midis = useMemo(() => run.notes.map((n) => n.midi), [run.notes])
  const noteName = (i: number) => formatNote(run.notes[i]!, { naming: noteNaming })
  const playedName = (m: number) =>
    formatNote(spellMidi(m, run.keySignature < 0 ? 'flat' : 'sharp'), { naming: noteNaming })

  const history = useLiveQuery(
    () => recentScaleRuns(getDatabase(), tonic, pattern, 8),
    [tonic, pattern],
  )

  const player = useRunPlayer()
  const [phase, setPhase] = useState<Phase>('idle')
  const [take, setTake] = useState<Take | null>(null)
  const [heard, setHeard] = useState(0)
  const [leakFound, setLeakFound] = useState(() => getLeakCheck() === 'leak')
  // Listening back to the take (FR-SC-11).
  const takePlayback = useTakePlayback()
  const [selected, setSelected] = useState<number | null>(null)
  const busy = phase !== 'idle'
  const shownTake = take?.runKey === runKey ? take : null
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange])

  // ---------- Microphone ----------
  const trace = useRef<TraceSample[]>([])
  /** Leak check frames, with their level. */
  const leakTrace = useRef<(TraceSample & { db: number })[]>([])
  const capturing = useRef(false)
  const checking = useRef(false)
  const aborted = useRef(false)
  /** What the current Kéo cùng plays. */
  const [alongMode, setAlongMode] = useState<Accompaniment>('full')
  const recorder = useRef(new TakeRecorder())
  const mic = useMicPitch(
    (s) => {
      if (capturing.current) trace.current.push({ t: s.ctxTime, hz: s.hz })
      if (checking.current) leakTrace.current.push({ t: s.ctxTime, hz: s.hz, db: s.rmsDb })
    },
    (chunk, sampleRate, endTime) => {
      if (capturing.current) recorder.current.push(chunk.samples, sampleRate, endTime)
    },
  )
  const latency = () => gridLatencySeconds(calibratedLatencyMs, outputLatencyMs())
  const openMic = async (): Promise<boolean> => {
    if (!(await mic.start())) return false
    const low = hzFromCents(midiToHz(Math.min(...midis), a4Hz), -150)
    const high = hzFromCents(midiToHz(Math.max(...midis), a4Hz), 150)
    mic.setRange(low, high)
    return true
  }
  const { stop: stopMic } = mic
  useEffect(() => () => stopMic(), [stopMic])

  // Tự kéo: how many notes have been recognised so far (deviations stay hidden until Xong).
  useEffect(() => {
    if (phase !== 'self') return
    const id = window.setInterval(() => {
      const found = alignRun(segmentNotes(trace.current), midis, a4Hz)
      setHeard(found.filter((h) => h !== null).length)
    }, 500)
    return () => window.clearInterval(id)
  }, [phase, midis, a4Hz])

  // ---------- Actions ----------
  const listen = async () => {
    takePlayback.stop()
    setPhase('listen')
    const playback = await player.play({
      timeline,
      midis,
      a4Hz,
      model: true,
      clicks: click ? 'all' : 'countIn',
    })
    await playback.finished
    setPhase('idle')
  }

  const startSelf = async () => {
    takePlayback.stop()
    setTake(null)
    if (!(await openMic())) return
    trace.current = []
    recorder.current = new TakeRecorder()
    setHeard(0)
    capturing.current = true
    setPhase('self')
    if (click) {
      // A metronome to play along to, twice as long as the run for a slow take.
      const beats = (timeline.total - timeline.musicStart) / timeline.beatSeconds
      const clicks = buildTimeline(Math.ceil(2 * beats * notesPerBeat), {
        bpm,
        notesPerBeat,
        meter,
      })
      void player.play({
        timeline: clicks,
        midis: [],
        a4Hz,
        model: false,
        clicks: 'all',
        follow: false,
        open: true,
      })
    }
  }

  /**
   * FR-SC-05: plays a short tone that is not in the run and listens for it. If the microphone
   * hears it, the speakers leak into the mic and Kéo cùng switches to "Chỉ nhịp".
   */
  const checkLeak = async (): Promise<boolean> => {
    setPhase('check')
    const ctx = await unlockAudio()
    const toneHz = midiToHz(TEST_TONE_MIDI, a4Hz)
    leakTrace.current = []
    checking.current = true
    const start = ctx.currentTime + 0.1
    scheduleTones(
      ctx,
      getMasterBus(),
      [{ hz: toneHz, duration: TEST_TONE_SECONDS, timbre: 'violin' }],
      start,
    )
    const lag = latency()
    await new Promise((r) => window.setTimeout(r, (TEST_TONE_SECONDS + 0.25 + lag) * 1000))
    checking.current = false
    const window_ = leakTrace.current.filter(
      (s) => s.t >= start + lag + 0.15 && s.t <= start + lag + TEST_TONE_SECONDS - 0.05,
    )
    return heardTestTone(window_, toneHz)
  }

  const startAlong = async () => {
    takePlayback.stop()
    setTake(null)
    aborted.current = false
    if (!(await openMic())) return
    if (accompaniment === 'full' && getLeakCheck() === null) {
      const leaked = await checkLeak()
      if (aborted.current) return
      setLeakCheck(leaked ? 'leak' : 'clear')
      setLeakFound(leaked)
    }
    // A leak only changes this app session, never the saved choice, and the warning offers to
    // play the model anyway.
    const mode: Accompaniment = getLeakCheck() === 'leak' ? 'click' : accompaniment
    setAlongMode(mode)
    trace.current = []
    recorder.current = new TakeRecorder()
    capturing.current = true
    setPhase('along')
    const playback = await player.play({
      timeline,
      midis,
      a4Hz,
      model: mode === 'full',
      clicks: click || mode === 'click' ? 'all' : 'countIn',
    })
    const done = await playback.finished
    if (!done) return
    const lag = latency()
    // Let the last microphone frames arrive.
    await new Promise((r) => window.setTimeout(r, (lag + 0.15) * 1000))
    capturing.current = false
    stopMic()
    setPhase('idle')
    const notes = timeline.notes.map((n) => ({
      start: playback.startTime + n.start,
      duration: n.duration,
    }))
    const samples: TimedPitch[] = trace.current
    const measured = gridMeasure(samples, notes, { latency: lag })
    // Each note's slot of the grid, as the microphone heard it.
    const spans = notes.map((n) => ({
      start: n.start + lag,
      end: n.start + lag + n.duration,
    }))
    await save(scoreMeasured(measured, midis, a4Hz, inTuneToleranceCents), spans, 'along', mode)
  }

  const save = async (
    results: RunNoteResult[],
    spans: (NoteSpan | null)[],
    mode: 'self' | 'along',
    along?: Accompaniment,
  ) => {
    const summary = summarizeRun(results)
    const db = getDatabase()
    const [previous] = await recentScaleRuns(db, tonic, pattern, 1)
    const recording = recorder.current.finish()
    recorder.current = new TakeRecorder()
    setTake({ runKey, results, summary, previous: previous ?? null, recording, spans })
    // Start on the worst note, the one most worth hearing again.
    setSelected(summary.worst[0] ?? 0)
    if (summary.counts.missed === results.length) return
    await addScaleRun(db, {
      tonic,
      pattern,
      mode,
      ...(along ? { accompaniment: along } : {}),
      bpm,
      notesPerBeat,
      click,
      a4Hz,
      toleranceCents: inTuneToleranceCents,
      notes: results.map((r) => ({
        midi: r.midi,
        status: r.status,
        cents: r.cents,
        ...(r.playedMidi !== undefined ? { playedMidi: r.playedMidi } : {}),
      })),
      counts: summary.counts,
      meanAbsCents: summary.meanAbsCents,
    })
  }

  const finishSelf = async () => {
    capturing.current = false
    player.stop()
    stopMic()
    setPhase('idle')
    const matched = alignRunSegments(segmentNotes(trace.current), midis, a4Hz)
    const measured = matched.map((s) => s?.medianHz ?? null)
    const spans = matched.map((s) => (s ? { start: s.start, end: s.end } : null))
    await save(scoreMeasured(measured, midis, a4Hz, inTuneToleranceCents), spans, 'self')
  }

  const stop = () => {
    aborted.current = true
    capturing.current = false
    checking.current = false
    player.stop()
    stopMic()
    setPhase('idle')
  }

  const states: NoteState[] | undefined = shownTake?.results.map((r) => r.status)
  const titles = run.notes.map((_, i) => {
    const r = shownTake?.results[i]
    return r ? describeResult(r, noteName(i), playedName) : noteName(i)
  })
  const micMessage = MIC_STATUS_MESSAGES[mic.status]
  // Listening back: after a take with something heard, while nothing else is running.
  const listenBack =
    !busy &&
    shownTake?.recording != null &&
    shownTake.summary.counts.missed < shownTake.results.length
  const pickNote = (index: number) => {
    if (!shownTake?.recording) return
    setSelected(index)
    void takePlayback.playNoteAt(
      shownTake.recording,
      shownTake.spans,
      index,
      midis,
      a4Hz,
      'alternate',
    )
  }
  const { stop: stopTakePlayback } = takePlayback
  useEffect(() => {
    if (!listenBack) stopTakePlayback()
  }, [listenBack, stopTakePlayback])

  return (
    <>
      <Surface className="mt-4 p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">{run.title}</h2>
          <p className="text-sm text-muted-foreground">
            Hoá biểu: {describeSignature(run.keySignature)} · Nhịp {meter.beats}/4
          </p>
        </div>
        <ScoreView
          events={run.events}
          meter={meter}
          keySignature={run.keySignature}
          title={run.title}
          current={player.current ?? takePlayback.current}
          states={states}
          titles={titles}
          selected={listenBack ? selected : null}
          onNoteClick={listenBack ? pickNote : undefined}
        />

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {phase === 'idle' && (
            <>
              <button type="button" className="btn btn--primary" onClick={() => void listen()}>
                <Play aria-hidden="true" className="size-4" /> Nghe mẫu
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => void startAlong()}>
                <Headphones aria-hidden="true" className="size-4" /> Kéo cùng
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => void startSelf()}>
                <Mic aria-hidden="true" className="size-4" /> Tự kéo
              </button>
            </>
          )}
          {(phase === 'check' || phase === 'along') && (
            <>
              <button type="button" className="btn btn--quiet" onClick={stop}>
                <Square aria-hidden="true" className="size-4" /> Dừng
              </button>
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {phase === 'check'
                  ? 'Đang kiểm tra micro có nghe lọt tiếng loa không…'
                  : (player.current === null
                      ? 'Đếm vào, kéo từ phách đầu ô sau…'
                      : `Nốt ${player.current + 1}/${run.notes.length}`) +
                    (alongMode === 'click' ? ' (chỉ gõ nhịp, không phát bài mẫu)' : '')}
              </span>
            </>
          )}
          {phase === 'listen' && (
            <>
              <button type="button" className="btn btn--quiet" onClick={stop}>
                <Square aria-hidden="true" className="size-4" /> Dừng
              </button>
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {player.current === null
                  ? 'Đếm vào…'
                  : `Nốt ${player.current + 1}/${run.notes.length}`}
              </span>
            </>
          )}
          {phase === 'self' && (
            <>
              <button type="button" className="btn btn--primary" onClick={() => void finishSelf()}>
                <Check aria-hidden="true" className="size-4" /> Xong
              </button>
              <button type="button" className="btn btn--quiet" onClick={stop}>
                <X aria-hidden="true" className="size-4" /> Huỷ
              </button>
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {mic.status === 'listening'
                  ? `Đang nghe, đã nhận ra ${heard}/${run.notes.length} nốt`
                  : 'Đang mở micro…'}
              </span>
            </>
          )}
        </div>
        {phase === 'self' && (
          <p className="mt-3 text-sm text-muted-foreground">
            Kéo cả bài theo tốc độ của bạn, mỗi nốt giữ rõ. Kéo xong bấm Xong để xem từng nốt.
          </p>
        )}
        {leakFound && (
          <Alert className="mt-4" data-testid="leak-warning">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>Micro nghe lọt tiếng loa.</AlertTitle>
            <AlertDescription>
              <p>
                Lần này Kéo cùng chỉ gõ nhịp, để tiếng bài mẫu không bị chấm thay tiếng đàn. Nếu bạn
                đang đeo tai nghe có dây, cứ phát bài mẫu: tiếng đàn to hơn nhiều nên vẫn chấm đúng.
              </p>
              <button
                type="button"
                className="btn btn--quiet mt-2 min-h-10 text-sm"
                disabled={busy}
                onClick={() => {
                  setLeakCheck('clear')
                  setLeakFound(false)
                }}
              >
                Vẫn phát bài mẫu
              </button>
            </AlertDescription>
          </Alert>
        )}
        {mic.notice && <p className="mt-3 text-sm text-caution">{mic.notice}</p>}
        {micMessage && <p className="mt-3 text-sm text-sharp">{micMessage}</p>}

        {shownTake &&
          (shownTake.summary.counts.missed === shownTake.results.length ? (
            <p className="mt-5 text-sm" data-testid="run-empty">
              Chưa nhận ra nốt nào. Kiểm tra micro, kéo rõ từng nốt rồi thử lại.
            </p>
          ) : (
            <RunResult
              results={shownTake.results}
              summary={shownTake.summary}
              previous={shownTake.previous}
              noteName={noteName}
              playedName={playedName}
              onPickNote={listenBack ? pickNote : undefined}
            />
          ))}
        {listenBack && shownTake.recording && (
          <TakePlayback
            recording={shownTake.recording}
            spans={shownTake.spans}
            results={shownTake.results}
            midis={midis}
            a4Hz={a4Hz}
            selected={selected}
            onSelect={setSelected}
            playback={takePlayback}
            noteName={noteName}
            playedName={playedName}
          />
        )}
      </Surface>

      <Surface variant="card" className="mt-4 p-4 sm:p-6">
        <h2 className="mb-3 font-semibold">Các lượt gần nhất</h2>
        <RunHistory takes={history ?? []} />
      </Surface>
    </>
  )
}
