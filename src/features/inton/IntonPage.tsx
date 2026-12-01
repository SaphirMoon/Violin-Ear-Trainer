import { useLiveQuery } from 'dexie-react-hooks'
import { NativeSelect } from '@/components/ui/native-select'
import { ArrowDown, ArrowLeft, ArrowRight, Split } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { recordTrial } from '../../app/sessionStore'
import { TIMBRE_LABELS, type Timbre } from '../../audio/timbres'
import { getDatabase } from '../../db/db'
import { saveSkillState } from '../../db/repo'
import { DRONE_INTERVALS, INTERVALS, type IntervalName } from '../../theory/intervals'
import { correctedReactionMs } from '../../training/discrimination'
import {
  answerInton,
  currentLevel,
  describeInton,
  recentIntonAccuracy,
  skillKey,
  startInton,
  type IntonState,
  type IntonStep,
  type IntonTrial,
  INTON_SETS,
  type IntonSetId,
} from '../../training/intonation'
import { judgementText, type Judgement } from '../../training/judgement'
import { defaultRng } from '../../training/rng'
import type { StaircaseState } from '../../training/staircase'
import { formatCents, formatPercent } from '../../ui/format'
import { Surface } from '../../ui/Surface'
import { JudgementLabel } from '../../ui/JudgementLabel'
import { HeadphoneNotice } from '../../ui/HeadphoneNotice'
import { PageHeader } from '../../ui/PageHeader'
import { ReplayButton } from '../../ui/ReplayButton'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'
import { SliderPractice } from './SliderPractice'
import { useTonePlayer } from '../shared/useTonePlayer'

const NOTE_SECONDS = 1.8
const AUTO_NEXT_MS = 900
const INTON_TIMBRES: readonly Timbre[] = ['complex', 'violin']

/** A practice set ('set:basic') or a single interval ('P5'). */
type IntervalChoice = `set:${IntonSetId}` | IntervalName

function resolveChoice(choice: IntervalChoice): {
  intervals: readonly IntervalName[]
  roots?: readonly number[]
} {
  if (choice.startsWith('set:')) return INTON_SETS[choice.slice(4) as IntonSetId]
  return { intervals: [choice as IntervalName] }
}

const ANSWERS: { judgement: Judgement; key: string; icon: typeof ArrowLeft; tone: string }[] = [
  { judgement: 'flat', key: 'ArrowLeft', icon: ArrowLeft, tone: 'text-fg-faint' },
  { judgement: 'in-tune', key: 'ArrowDown', icon: ArrowDown, tone: 'text-fg-faint' },
  { judgement: 'sharp', key: 'ArrowRight', icon: ArrowRight, tone: 'text-fg-faint' },
]

function intervalLabel(i: IntervalName) {
  return INTERVALS[i].label
}

export function IntonPage() {
  const { a4Hz, outputLatencyMs } = useSettings((s) => s.settings)
  const [choice, setChoice] = useState<IntervalChoice>('set:basic')
  const [mode, setMode] = useState<'judge' | 'slider'>('judge')
  const [sliderRun, setSliderRun] = useState<ReturnType<typeof resolveChoice> | null>(null)
  const [timbre, setTimbre] = useState<Timbre>('complex')
  const [state, setState] = useState<IntonState | null>(null)
  const [feedback, setFeedback] = useState<IntonStep | null>(null)
  const [answered, setAnswered] = useState(0)
  const saved = useLiveQuery(
    () => getDatabase().skillState.bulkGet(DRONE_INTERVALS.map(skillKey)),
    [],
  )
  const drone = useDrone()
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const playTrial = useCallback(
    async (trial: IntonTrial, t: Timbre) => {
      const restarted = await drone.play([trial.droneHz], t)
      const handle = await play([
        {
          hz: trial.targetHz,
          duration: NOTE_SECONDS,
          timbre: t,
          offset: restarted ? 0.9 : 0.15,
          gainDb: trial.gainDb,
        },
      ])
      onset.current = handle.onsetAt(0)
    },
    [drone, play],
  )

  const present = useCallback(
    (s: IntonState) => {
      setFeedback(null)
      accepting.current = true
      void playTrial(s.current, s.timbre)
    },
    [playTrial],
  )

  const begin = () => {
    const { intervals, roots } = resolveChoice(choice)
    if (mode === 'slider') {
      setSliderRun({ intervals, roots })
      return
    }
    const savedStairs: Partial<Record<IntervalName, StaircaseState>> = {}
    DRONE_INTERVALS.forEach((i, idx) => {
      const st = saved?.[idx]?.staircase
      if (st) savedStairs[i] = st
    })
    const s = startInton(intervals, timbre, a4Hz, defaultRng, savedStairs, roots)
    setState(s)
    setAnswered(0)
    present(s)
  }

  const finish = () => {
    window.clearTimeout(timer.current)
    stop()
    drone.stop()
    setState(null)
    setFeedback(null)
  }

  const next = () => {
    if (!state || !feedback) return
    window.clearTimeout(timer.current)
    present(state)
  }

  const respond = (answer: Judgement) => {
    if (!state || !accepting.current) return
    accepting.current = false
    const step = answerInton(state, answer, defaultRng)
    const { trial } = step
    const db = getDatabase()
    void recordTrial({
      module: 'inton',
      exerciseType: `drone-${trial.interval}`,
      timbre: state.timbre,
      interval: trial.interval,
      referenceHz: trial.droneHz,
      targetHz: trial.targetHz,
      deviationCents: trial.offsetCents,
      correctAnswer: trial.correctAnswer,
      userAnswer: answer,
      isCorrect: step.correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: step.levelCents,
    })
    const stair = step.state.staircases[trial.interval]!
    void saveSkillState(db, skillKey(trial.interval), {
      currentDeltaCents: stair.level,
      staircase: stair,
    })
    setState(step.state)
    setFeedback(step)
    setAnswered((n) => n + 1)
    if (step.correct) timer.current = window.setTimeout(() => present(step.state), AUTO_NEXT_MS)
  }

  const replay = () => {
    if (!state) return
    void playTrial(feedback ? feedback.trial : state.current, state.timbre)
  }

  /** FR-IN-03: the note as played, then in tune, over the same drone. */
  const compare = () => {
    if (!state || !feedback) return
    window.clearTimeout(timer.current)
    const t = feedback.trial
    void drone.play([t.droneHz], state.timbre)
    const tones =
      t.offsetCents === 0
        ? [{ hz: t.inTuneHz, duration: 1.5, timbre: state.timbre, offset: 0.15 }]
        : [
            { hz: t.targetHz, duration: 1.5, timbre: state.timbre, offset: 0.15 },
            { hz: t.inTuneHz, duration: 1.5, timbre: state.timbre, offset: 2.0 },
          ]
    void play(tones)
  }

  useHotkeys(
    {
      ArrowLeft: () => respond('flat'),
      ArrowDown: () => respond('in-tune'),
      ArrowRight: () => respond('sharp'),
      ' ': replay,
      c: compare,
      Enter: next,
    },
    state !== null,
  )

  if (sliderRun) {
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Nghe phô" />
        <SliderPractice
          intervals={sliderRun.intervals}
          roots={sliderRun.roots}
          timbre={timbre}
          a4Hz={a4Hz}
          outputLatencyMs={outputLatencyMs}
          onExit={() => setSliderRun(null)}
        />
      </section>
    )
  }

  if (state) {
    const accuracy = recentIntonAccuracy(state)
    const shown = feedback ? feedback.trial : state.current
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Nghe phô" />
        <StatStrip
          stats={[
            { label: 'Lượt trong buổi', value: String(answered) },
            {
              label: 'Đúng (20 lượt gần nhất)',
              value: accuracy === null ? '–' : formatPercent(accuracy),
            },
            {
              label: `Độ lệch, ${intervalLabel(shown.interval).toLowerCase()} (cent)`,
              value: formatCents(currentLevel(state, shown.interval)),
            },
          ]}
        />
        <Surface className="p-6 sm:p-8">
          <div className="min-h-16 text-center" aria-live="polite">
            {feedback ? (
              <>
                <p
                  className={`text-lg font-semibold ${feedback.correct ? 'text-in-tune' : 'text-sharp'}`}
                >
                  {feedback.correct
                    ? 'Đúng'
                    : `Chưa đúng, đáp án là ${judgementText(feedback.trial.correctAnswer)}`}
                </p>
                <p className="mx-auto max-w-[52ch] text-fg-dim">
                  {describeInton(feedback.trial, state.timbre)}
                </p>
              </>
            ) : (
              <p className="pt-3 text-lg">
                {intervalLabel(shown.interval)} trên âm nền. Nốt đè non, đúng hay già?
              </p>
            )}
          </div>

          <div className="mt-8">
            <ReplayButton onClick={replay} />
          </div>

          <div className="mt-8 grid grid-cols-3 gap-3">
            {ANSWERS.map(({ judgement, icon: Icon, tone }) => (
              <button
                key={judgement}
                type="button"
                className="btn btn--quiet btn--answer flex-col gap-1"
                disabled={feedback !== null}
                onClick={() => respond(judgement)}
              >
                <Icon aria-hidden="true" className={`size-5 ${tone}`} />
                <JudgementLabel judgement={judgement} />
              </button>
            ))}
          </div>

          <div className="mt-4 flex min-h-12 flex-wrap items-center gap-3">
            {feedback && (
              <button type="button" className="btn btn--quiet" onClick={compare}>
                <Split aria-hidden="true" className="size-4" />
                {feedback.trial.offsetCents === 0 ? 'Nghe lại bản đúng' : 'So sánh lệch và đúng'}
              </button>
            )}
            {feedback && (
              <button type="button" className="btn btn--primary ml-auto" onClick={next}>
                Tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-fg-faint">
            Phím ← non, ↓ đúng, → già. Space nghe lại, C so sánh, Enter sang lượt tiếp.
          </p>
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
        heading="Nghe phô"

        summary="Một âm nền vang liên tục, rồi một nốt đè lên. Đúng là khi hai âm hoà vào nhau, không còn tiếng phách (tiếng đập nhịp nhàng). Lệch càng nhiều, phách càng nhanh."
      />
      <div className="grid gap-6">
        <HeadphoneNotice />
        <details className="max-w-[64ch] text-sm leading-relaxed text-fg-dim">
          <summary className="cursor-pointer text-fg">Nghe thế nào là đúng?</summary>
          <p className="mt-2">
            Chấm theo tỉ lệ thuần: đồng âm 1:1, quãng 8 2:1, quãng 5 3:2, quãng 4 4:3, quãng 3
            trưởng 5:4, quãng 3 thứ 6:5, quãng 6 trưởng 5:3. Đúng là khi hai âm hòa vào nhau, không
            còn phách. Quãng 3 và 6 thuần thấp hoặc cao hơn piano tới ~16 cent, đúng như khi chơi
            hai dây.
          </p>
        </details>
        <Surface className="grid gap-6 p-6 sm:p-8">
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Quãng</span>
            <NativeSelect
              className="w-full max-w-md [&_select]:h-10"
              value={choice}
              onChange={(e) => setChoice(e.target.value as IntervalChoice)}
            >
              <optgroup label="Nhóm bài">
                {(Object.keys(INTON_SETS) as IntonSetId[]).map((id) => (
                  <option key={id} value={`set:${id}`}>
                    {INTON_SETS[id].label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Từng quãng">
                {DRONE_INTERVALS.map((i) => (
                  <option key={i} value={i}>
                    {intervalLabel(i)}
                  </option>
                ))}
              </optgroup>
            </NativeSelect>
          </label>
          <Segmented<'judge' | 'slider'>
            label="Kiểu bài"
            options={[
              { value: 'judge', label: 'Non / Đúng / Già' },
              { value: 'slider', label: 'Tự chỉnh nốt' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Segmented
            label="Âm sắc"
            options={INTON_TIMBRES.map((t) => ({ value: t, label: TIMBRE_LABELS[t] }))}
            value={timbre}
            onChange={setTimbre}
          />
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" className="btn btn--primary" onClick={begin}>
              Bắt đầu
            </button>
            <p className="text-sm text-fg-dim">
              {resolveChoice(choice)
                .intervals.map((i) => {
                  const level = saved?.[DRONE_INTERVALS.indexOf(i)]?.currentDeltaCents
                  return `${intervalLabel(i)}: ${level ? formatCents(level) : '30'} cent`
                })
                .join('; ')}
            </p>
          </div>
        </Surface>
      </div>
    </section>
  )
}
