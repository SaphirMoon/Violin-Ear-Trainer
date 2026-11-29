import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowRight, Headphones, Mic, RotateCcw, Volume2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { getDatabase } from '../../db/db'
import { addPlayTake } from '../../db/repo'
import { formatNote, spellMidi } from '../../theory/notes'
import { hzFromCents } from '../../theory/pitch'
import { analyseHeldNote, type HeldNote, type TraceSample } from '../../training/heldNote'
import { JUDGEMENT_LABELS, type Judgement } from '../../training/judgement'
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
import { Glass } from '../../ui/Glass'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'
import { useTonePlayer } from '../shared/useTonePlayer'
import { TakeChart } from './TakeChart'

const ANSWERS: { judgement: Judgement; key: string; icon: typeof ArrowLeft; tone: string }[] = [
  { judgement: 'flat', key: 'ArrowLeft', icon: ArrowLeft, tone: 'text-flat' },
  { judgement: 'in-tune', key: 'ArrowDown', icon: ArrowDown, tone: 'text-in-tune' },
  { judgement: 'sharp', key: 'ArrowRight', icon: ArrowRight, tone: 'text-sharp' },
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
  const [withDrone, setWithDrone] = useState(false)
  const [phase, setPhase] = useState<Phase>('setup')
  const [target, setTarget] = useState<PlayTarget | null>(null)
  const [result, setResult] = useState<{ take: TakeResult; note: HeldNote } | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [session, setSession] = useState<boolean[]>([])
  const samples = useRef<TraceSample[]>([])
  const capturing = useRef(false)
  const recent = useLiveQuery(
    () => getDatabase().playTakes.orderBy('createdAt').reverse().limit(50).toArray(),
    [],
  )
  const drone = useDrone(-12)
  const { play } = useTonePlayer()
  const mic = useMicPitch((s) => {
    if (capturing.current) samples.current.push({ t: s.at / 1000, hz: s.hz })
  })

  const beginTake = async (t: PlayTarget) => {
    setTarget(t)
    setResult(null)
    setHint(null)
    mic.setRange(
      hzFromCents(t.referenceHz, -WINDOW_CENTS),
      hzFromCents(t.referenceHz, WINDOW_CENTS),
    )
    samples.current = []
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
    const take = scoreTake(self, note.medianCents, inTuneToleranceCents)
    void addPlayTake(getDatabase(), {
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
    setResult({ take, note })
    setPhase('result')
  }

  const finish = () => {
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
    },
    phase !== 'setup',
  )

  const overall = calibration(recent ?? [])
  const message = MIC_STATUS_MESSAGES[mic.status]

  if (phase !== 'setup' && target) {
    const sessionMatch = calibration(session.map((matched) => ({ matched })))
    const hearing = mic.latest?.hz != null
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Tự nghe" tier={4} />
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
        <Glass className="p-6 sm:p-8">
          <div className="text-center">
            <p className="text-sm text-ivory-dim">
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
                className="mt-5 flex items-center justify-center gap-2 text-sm text-ivory-dim"
                aria-live="polite"
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 rounded-full ${hearing ? 'bg-in-tune' : 'bg-white/20'}`}
                />
                {hearing ? 'Đang nghe thấy nốt' : 'Kéo và giữ khoảng 2 giây, rồi tự chấm'}
              </p>
              {hint && <p className="mt-2 text-center text-sm text-caution">{hint}</p>}
              <div className="mt-6 grid grid-cols-3 gap-3">
                {ANSWERS.map(({ judgement, icon: Icon, tone }) => (
                  <button
                    key={judgement}
                    type="button"
                    className="btn btn--glass btn--answer flex-col gap-1"
                    onClick={() => judge(judgement)}
                  >
                    <Icon aria-hidden="true" className={`size-5 ${tone}`} />
                    {JUDGEMENT_LABELS[judgement]}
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
                  <dt className="text-xs text-ivory-dim">Bạn chấm</dt>
                  <dd className="text-lg font-semibold">
                    {JUDGEMENT_LABELS[result.take.selfJudgement]}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ivory-dim">Micro đo</dt>
                  <dd className="display-number text-2xl font-semibold" data-testid="play-cents">
                    {signedCents(result.take.medianCents)} cent
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-ivory-dim">Tức là</dt>
                  <dd className="text-lg font-semibold">
                    {JUDGEMENT_LABELS[result.take.actualJudgement]}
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
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn--glass"
              onClick={() => void listenToReference()}
            >
              <Volume2 aria-hidden="true" className="size-4" /> Nghe nốt mẫu
            </button>
            <button type="button" className="btn btn--glass" onClick={retry}>
              <RotateCcw aria-hidden="true" className="size-4" /> Kéo lại
            </button>
            {phase === 'result' && (
              <button type="button" className="btn btn--primary ml-auto" onClick={nextNote}>
                Nốt tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-ivory-faint">
            Phím ← non, ↓ đúng, → già. R kéo lại, Enter sang nốt tiếp.
          </p>
          {message && <p className="mt-3 text-sm text-sharp">{message}</p>}
        </Glass>
        <button type="button" className="btn btn--glass mt-4" onClick={finish}>
          Kết thúc buổi
        </button>
      </section>
    )
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Tự nghe"
        tier={4}
        summary="App chọn một nốt, bạn kéo và giữ nốt đó, tự chấm non, đúng hay già. Chỉ sau khi bạn chấm, app mới hiện số cent micro đo được."
      />
      <div className="grid gap-3">
        <Glass variant="card" className="flex items-start gap-3 p-4">
          <Headphones
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-amber"
            strokeWidth={1.75}
          />
          <p className="text-sm leading-relaxed text-ivory-dim">
            Đặt máy gần đàn. Nếu bật âm nền, hãy nghe âm nền qua tai nghe một bên để loa không lọt
            vào micro. Với âm nền, nốt đúng được tính theo tỉ lệ thuần.
          </p>
        </Glass>
        <Glass className="grid gap-6 p-6 sm:p-8">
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
            <p className="text-sm text-ivory-dim">
              {overall === null
                ? 'Chưa có lượt nào.'
                : `Độ khớp ${(recent ?? []).length} lượt gần nhất: ${formatPercent(overall)}`}
            </p>
          </div>
          {message && <p className="text-sm text-sharp">{message}</p>}
        </Glass>
      </div>
    </section>
  )
}
