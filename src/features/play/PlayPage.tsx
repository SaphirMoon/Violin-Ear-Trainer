import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Headphones,
  Mic,
  RotateCcw,
  Volume2,
  ArrowLeftRight,
  Layers,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { recordTake } from '../../app/sessionStore'
import { getDatabase } from '../../db/db'
import { formatNote, spellMidi } from '../../theory/notes'
import { hzFromCents } from '../../theory/pitch'
import { analyseHeldNote, type HeldNote, type TraceSample } from '../../training/heldNote'
import { judgementText, type Judgement } from '../../training/judgement'
import {
  NOTE_SET_LABELS,
  PLAY_NOTE_SETS,
  calibration,
  pickTarget,
  scoreTake,
  type NoteSet,
  type PlayTarget,
  type TakeResult,
} from '../../training/playJudge'
import { defaultRng } from '../../training/rng'
import { formatPercent } from '../../ui/format'
import { Surface } from '../../ui/Surface'
import { JudgementLabel } from '../../ui/JudgementLabel'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'
import { useTonePlayer } from '../shared/useTonePlayer'
import { TakeChart } from './TakeChart'
import { ScalePractice } from './ScalePractice'
import type { ScaleOctaves } from '../../training/scale'
import { DEFAULT_UNLOCKED_KEYS, KEYS, type KeyId } from '../../theory/keys'
import { useComparison, type CompareMode, type Recording } from './useComparison'
import { sliceRecording, type AudioChunk } from '../../audio/recording'

const COMPARE_BUTTONS: { mode: CompareMode; label: string; icon: typeof Mic }[] = [
  { mode: 'mine', label: 'Nghe lại bạn kéo', icon: Mic },
  { mode: 'reference', label: 'Nghe nốt đúng', icon: Volume2 },
  { mode: 'alternate', label: 'Xen kẽ', icon: ArrowLeftRight },
  { mode: 'overlay', label: 'Chồng hai âm', icon: Layers },
]

const ANSWERS: { judgement: Judgement; key: string; icon: typeof ArrowLeft; tone: string }[] = [
  { judgement: 'flat', key: 'ArrowLeft', icon: ArrowLeft, tone: 'text-fg-faint' },
  { judgement: 'in-tune', key: 'ArrowDown', icon: ArrowDown, tone: 'text-fg-faint' },
  { judgement: 'sharp', key: 'ArrowRight', icon: ArrowRight, tone: 'text-fg-faint' },
]

/** Detection window around the target: wide enough for bad intonation, narrow enough to ignore a fifth-below drone. */
const WINDOW_CENTS = 150

function signedCents(c: number) {
  const r = Math.round(c)
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0'
}

type Phase = 'setup' | 'take' | 'result'

export function PlayPage() {
  const { a4Hz, noteNaming, inTuneToleranceCents } = useSettings((s) => s.settings)
  const [set, setSet] = useState<NoteSet>('open')
  const [exercise, setExercise] = useState<'single' | 'scale'>('single')
  const [scaleKey, setScaleKey] = useState<KeyId>('G')
  const [scaleOctaves, setScaleOctaves] = useState<ScaleOctaves>(1)
  const [scaleRun, setScaleRun] = useState(false)
  const [withDrone, setWithDrone] = useState(false)
  const [phase, setPhase] = useState<Phase>('setup')
  const [target, setTarget] = useState<PlayTarget | null>(null)
  const [result, setResult] = useState<{
    take: TakeResult
    note: HeldNote
    recordingSeconds: number
  } | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [session, setSession] = useState<boolean[]>([])
  const samples = useRef<TraceSample[]>([])
  const audio = useRef<AudioChunk[]>([])
  const micRate = useRef(48000)
  const recording = useRef<Recording | null>(null)
  const capturing = useRef(false)
  const recent = useLiveQuery(
    () => getDatabase().playTakes.orderBy('createdAt').reverse().limit(50).toArray(),
    [],
  )
  const drone = useDrone(-12)
  const { play } = useTonePlayer()
  const comparison = useComparison(play)
  const mic = useMicPitch(
    (s) => {
      if (capturing.current) samples.current.push({ t: s.at / 1000, hz: s.hz })
    },
    (chunk, sampleRate) => {
      if (!capturing.current) return
      micRate.current = sampleRate
      audio.current.push(chunk)
      // Keep at most ~20 s while waiting for the self-judgement.
      if (audio.current.length > 1000) audio.current.splice(0, audio.current.length - 1000)
    },
  )

  const beginTake = async (t: PlayTarget) => {
    setTarget(t)
    setResult(null)
    setHint(null)
    mic.setRange(
      hzFromCents(t.referenceHz, -WINDOW_CENTS),
      hzFromCents(t.referenceHz, WINDOW_CENTS),
    )
    samples.current = []
    audio.current = []
    recording.current = null
    comparison.stop()
    capturing.current = true
    setPhase('take')
    if (t.droneHz) await drone.play([t.droneHz], 'complex')
    else drone.stop()
  }

  const start = async () => {
    if (!(await mic.start())) return
    void beginTake(pickTarget(set, withDrone, a4Hz, defaultRng))
  }

  const nextNote = () => {
    if (phase !== 'result' || !target) return
    void beginTake(pickTarget(set, withDrone, a4Hz, defaultRng, target.midi))
  }

  const retry = () => {
    if (phase === 'setup' || !target) return
    void beginTake(target)
  }

  const listenToReference = async () => {
    if (!target) return
    capturing.current = false
    const handle = await play([{ hz: target.referenceHz, duration: 1.2, timbre: 'violin' }])
    await handle.finished
    // The reference came out of the speakers; do not count it as playing.
    samples.current = []
    audio.current = []
    capturing.current = phase === 'take'
  }

  const judge = (self: Judgement) => {
    if (phase !== 'take' || !target) return
    const note = analyseHeldNote(samples.current, target.referenceHz)
    if (!note) {
      setHint('Chưa nghe rõ nốt. Kéo nốt và giữ khoảng 2 giây, rồi chọn lại.')
      return
    }
    capturing.current = false
    // Keep just the held note (with a little lead-in and tail) for the comparison replay.
    recording.current = {
      samples: sliceRecording(
        audio.current,
        (note.onset - 0.12) * 1000,
        (note.end + 0.25) * 1000,
        micRate.current,
      ),
      sampleRate: micRate.current,
    }
    audio.current = []
    const take = scoreTake(self, note.medianCents, inTuneToleranceCents)
    void recordTake({
      targetMidi: target.midi,
      targetHz: target.referenceHz,
      droneInterval: target.droneInterval,
      measuredCentsMedian: note.medianCents,
      pitchTrace: note.trace,
      selfJudgement: take.selfJudgement,
      actualJudgement: take.actualJudgement,
      matched: take.matched,
    })
    setSession((s) => [...s, take.matched])
    setResult({
      take,
      note,
      recordingSeconds: recording.current.samples.length / recording.current.sampleRate,
    })
    setPhase('result')
  }

  const compare = (mode: CompareMode) => {
    if (phase !== 'result' || !target) return
    void comparison.compare(mode, recording.current, target.referenceHz)
  }

  const finish = () => {
    comparison.stop()
    capturing.current = false
    mic.stop()
    drone.stop()
    setPhase('setup')
    setTarget(null)
    setResult(null)
  }

  useHotkeys(
    {
      ArrowLeft: () => judge('flat'),
      ArrowDown: () => judge('in-tune'),
      ArrowRight: () => judge('sharp'),
      Enter: nextNote,
      r: retry,
      p: () => compare('mine'),
      n: () => compare('reference'),
      a: () => compare('alternate'),
      o: () => compare('overlay'),
    },
    phase !== 'setup',
  )

  const overall = calibration(recent ?? [])
  const message = MIC_STATUS_MESSAGES[mic.status]

  if (scaleRun) {
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Tự nghe" />
        <ScalePractice
          keyId={scaleKey}
          octaves={scaleOctaves}
          a4Hz={a4Hz}
          naming={noteNaming}
          onExit={() => setScaleRun(false)}
        />
      </section>
    )
  }

  if (phase !== 'setup' && target) {
    const sessionMatch = calibration(session.map((matched) => ({ matched })))
    const hearing = mic.latest?.hz != null
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Tự nghe" />
        <StatStrip
          stats={[
            { label: 'Nốt trong buổi', value: String(session.length) },
            {
              label: 'Tự chấm khớp micro',
              value: sessionMatch === null ? '–' : formatPercent(sessionMatch),
            },
            { label: 'Ngưỡng đúng (cent)', value: `±${inTuneToleranceCents}` },
          ]}
        />
        <Surface className="p-6 sm:p-8">
          <div className="text-center">
            <p className="text-sm text-fg-dim">
              {target.droneInterval ? 'Kéo nốt này trên âm nền' : 'Kéo nốt này'}
            </p>
            <p
              className="display-number mt-1 text-[4.5rem] leading-none font-semibold"
              data-testid="play-target"
            >
              {formatNote(spellMidi(target.midi), { naming: noteNaming })}
            </p>
          </div>

          {phase === 'take' && (
            <>
              <p
                className="mt-5 flex items-center justify-center gap-2 text-sm text-fg-dim"
                aria-live="polite"
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${hearing ? 'bg-in-tune' : 'bg-raised'}`}
                />
                {hearing ? 'Đang nghe thấy nốt' : 'Kéo và giữ khoảng 2 giây, rồi tự chấm'}
              </p>
              {hint && <p className="mt-2 text-center text-sm text-caution">{hint}</p>}
              <div className="mt-6 grid grid-cols-3 gap-3">
                {ANSWERS.map(({ judgement, icon: Icon, tone }) => (
                  <button
                    key={judgement}
                    type="button"
                    className="btn btn--quiet btn--answer flex-col gap-1"
                    onClick={() => judge(judgement)}
                  >
                    <Icon aria-hidden="true" className={`size-5 ${tone}`} />
                    <JudgementLabel judgement={judgement} />
                  </button>
                ))}
              </div>
            </>
          )}

          {phase === 'result' && result && (
            <div className="mt-6" aria-live="polite">
              <p
                className={`text-center text-lg font-semibold ${result.take.matched ? 'text-in-tune' : 'text-sharp'}`}
              >
                {result.take.matched ? 'Khớp với micro' : 'Chưa khớp với micro'}
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div>
                  <dt className="text-xs text-fg-dim">Bạn chấm</dt>
                  <dd className="text-lg font-semibold">
                    {judgementText(result.take.selfJudgement)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-dim">Micro đo</dt>
                  <dd className="display-number text-2xl font-semibold" data-testid="play-cents">
                    {signedCents(result.take.medianCents)} cent
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-dim">Tức là</dt>
                  <dd className="text-lg font-semibold">
                    {judgementText(result.take.actualJudgement)}
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <TakeChart
                  trace={result.note.trace}
                  toleranceCents={inTuneToleranceCents}
                  medianCents={result.take.medianCents}
                />
              </div>
              <div className="mt-5 rounded-[18px] border border-line bg-sunken p-4">
                <p className="text-sm font-semibold">So sánh với nốt đúng</p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {COMPARE_BUTTONS.map(({ mode, label, icon: Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      className="btn btn--quiet min-h-12 px-3 text-sm"
                      onClick={() => compare(mode)}
                    >
                      <Icon aria-hidden="true" className="size-4" /> {label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-fg-dim">
                  Khi chồng hai âm, nếu nghe tiếng "đập" nhịp nhàng là bạn đang lệch; đập càng nhanh
                  thì lệch càng nhiều. Bản ghi dài{' '}
                  <span data-testid="play-recording-seconds">
                    {result.recordingSeconds.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}
                  </span>{' '}
                  giây, chỉ giữ cho nốt này và không lưu lại.
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {phase === 'take' && (
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => void listenToReference()}
              >
                <Volume2 aria-hidden="true" className="size-4" /> Nghe nốt mẫu
              </button>
            )}
            <button type="button" className="btn btn--quiet" onClick={retry}>
              <RotateCcw aria-hidden="true" className="size-4" /> Kéo lại
            </button>
            {phase === 'result' && (
              <button type="button" className="btn btn--primary ml-auto" onClick={nextNote}>
                Nốt tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-fg-faint">
            Phím ← non, ↓ đúng, → già. R kéo lại, Enter sang nốt tiếp. Sau khi chấm: P nghe lại bạn
            kéo, N nghe nốt đúng, A xen kẽ, O chồng hai âm.
          </p>
          {mic.notice && <p className="mt-3 text-sm text-caution">{mic.notice}</p>}
          {message && <p className="mt-3 text-sm text-sharp">{message}</p>}
        </Surface>
        <button type="button" className="btn btn--quiet mt-4" onClick={finish}>
          Kết thúc buổi
        </button>
      </section>
    )
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Tự nghe"

        summary="App chọn một nốt, bạn kéo và giữ nốt đó, tự chấm non, đúng hay già. Chỉ sau khi bạn chấm, app mới hiện số cent micro đo được."
      />
      <div className="grid gap-3">
        <Surface variant="card" className="flex items-start gap-3 p-4">
          <Headphones
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-brand-text"
            strokeWidth={1.75}
          />
          <p className="text-sm leading-relaxed text-fg-dim">
            Đặt máy gần đàn. Nếu bật âm nền, hãy nghe âm nền qua tai nghe một bên để loa không lọt
            vào micro. Với âm nền, nốt đúng được tính theo tỉ lệ thuần.
          </p>
        </Surface>
        <Surface className="grid gap-6 p-6 sm:p-8">
          <Segmented<'single' | 'scale'>
            label="Bài"
            options={[
              { value: 'single', label: 'Nốt đơn, tự chấm' },
              { value: 'scale', label: 'Gam, chấm từng nốt' },
            ]}
            value={exercise}
            onChange={setExercise}
          />
          {exercise === 'scale' ? (
            <>
              <Segmented<KeyId>
                label="Giọng"
                options={DEFAULT_UNLOCKED_KEYS.map((k) => ({ value: k, label: KEYS[k].label }))}
                value={scaleKey}
                onChange={setScaleKey}
              />
              <Segmented<'1' | '2'>
                label="Số quãng 8"
                options={[
                  { value: '1', label: '1 quãng 8' },
                  { value: '2', label: '2 quãng 8' },
                ]}
                value={String(scaleOctaves) as '1' | '2'}
                onChange={(v) => setScaleOctaves(Number(v) as ScaleOctaves)}
              />
              <div>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setScaleRun(true)}
                >
                  <Mic aria-hidden="true" className="size-4" /> Bắt đầu gam
                </button>
              </div>
            </>
          ) : (
            <>
              <Segmented
                label="Nhóm nốt"
                options={PLAY_NOTE_SETS.map((s) => ({ value: s, label: NOTE_SET_LABELS[s] }))}
                value={set}
                onChange={setSet}
              />
              <Segmented<'off' | 'on'>
                label="Âm nền"
                options={[
                  { value: 'off', label: 'Không' },
                  { value: 'on', label: 'Có (chủ âm)' },
                ]}
                value={withDrone ? 'on' : 'off'}
                onChange={(v) => setWithDrone(v === 'on')}
              />
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => void start()}
                  disabled={mic.status === 'starting'}
                >
                  <Mic aria-hidden="true" className="size-4" /> Bắt đầu
                </button>
                <p className="text-sm text-fg-dim">
                  {overall === null
                    ? 'Chưa có lượt nào.'
                    : `Độ khớp ${(recent ?? []).length} lượt gần nhất: ${formatPercent(overall)}`}
                </p>
              </div>
            </>
          )}
          {mic.notice && <p className="text-sm text-caution">{mic.notice}</p>}
          {message && <p className="text-sm text-sharp">{message}</p>}
        </Surface>
      </div>
    </section>
  )
}
