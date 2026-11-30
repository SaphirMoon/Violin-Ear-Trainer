import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Maximize2, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useSettings } from '../../app/settingsStore'
import { recordTrial } from '../../app/sessionStore'
import { glideTone, tonePair } from '../../audio/synth'
import { TIMBRES, TIMBRE_LABELS, type Timbre } from '../../audio/timbres'
import { getDatabase } from '../../db/db'
import { getSkillState, saveSkillState } from '../../db/repo'
import { correctedReactionMs } from '../../training/discrimination'
import {
  answerDiscrim,
  describeTrial,
  exaggeratedTones,
  recentAccuracy,
  skillKey,
  startDiscrim,
  type DiscrimAnswer,
  type DiscrimMode,
  type DiscrimState,
  type DiscrimStep,
  type DiscrimTrial,
} from '../../training/discrimTraining'
import { VIOLIN_UNLOCK_CENTS, violinUnlock } from '../../training/milestones'
import { defaultRng } from '../../training/rng'
import { formatCents, formatPercent } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { HeadphoneNotice } from '../../ui/HeadphoneNotice'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useTonePlayer } from '../shared/useTonePlayer'

const AUTO_NEXT_MS = 700

interface AnswerButton {
  answer: DiscrimAnswer
  label: string
  icon: ReactNode
  key: string
}

const ANSWERS: Record<DiscrimMode, [AnswerButton, AnswerButton]> = {
  'higher-lower': [
    {
      answer: 'lower',
      label: 'Thấp hơn',
      icon: <ArrowDown className="size-6" />,
      key: 'ArrowDown',
    },
    { answer: 'higher', label: 'Cao hơn', icon: <ArrowUp className="size-6" />, key: 'ArrowUp' },
  ],
  'same-different': [
    { answer: 'same', label: 'Giống', icon: <ArrowLeft className="size-6" />, key: 'ArrowLeft' },
    {
      answer: 'different',
      label: 'Khác',
      icon: <ArrowRight className="size-6" />,
      key: 'ArrowRight',
    },
  ],
  glide: [
    {
      answer: 'lower',
      label: 'Trượt xuống',
      icon: <ArrowDown className="size-6" />,
      key: 'ArrowDown',
    },
    { answer: 'higher', label: 'Trượt lên', icon: <ArrowUp className="size-6" />, key: 'ArrowUp' },
  ],
}

const QUESTION: Record<DiscrimMode, string> = {
  'higher-lower': 'Âm thứ hai cao hơn hay thấp hơn?',
  'same-different': 'Hai âm giống hay khác nhau?',
  glide: 'Âm trượt lên hay trượt xuống?',
}

export function DiscrimPage() {
  const { a4Hz, outputLatencyMs } = useSettings((s) => s.settings)
  const [mode, setMode] = useState<DiscrimMode>('higher-lower')
  const [timbre, setTimbre] = useState<Timbre>('sine')
  const [state, setState] = useState<DiscrimState | null>(null)
  const [feedback, setFeedback] = useState<DiscrimStep | null>(null)
  const [answered, setAnswered] = useState(0)
  const unlock = useLiveQuery(async () => {
    const db = getDatabase()
    const [assessments, hl, sd, violinHl, violinSd] = await Promise.all([
      db.assessments.toArray(),
      getSkillState(db, skillKey('higher-lower', 'sine')),
      getSkillState(db, skillKey('same-different', 'sine')),
      getSkillState(db, skillKey('higher-lower', 'violin')),
      getSkillState(db, skillKey('same-different', 'violin')),
    ])
    const practice = [hl, sd].filter((x) => x !== undefined).map((x) => x!.currentDeltaCents)
    return violinUnlock(
      assessments.filter((a) => a.timbre === 'sine').map((a) => a.thresholdCents),
      practice.length ? Math.min(...practice) : undefined,
      violinHl !== undefined || violinSd !== undefined,
    )
  }, [])
  const saved = useLiveQuery(
    () => getSkillState(getDatabase(), skillKey(mode, timbre)),
    [mode, timbre],
  )
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const playTrial = useCallback(
    async (trial: DiscrimTrial, t: Timbre) => {
      if (trial.mode === 'glide') {
        const tone = glideTone(trial.referenceHz, trial.deviationCents, t, {
          gainDb: trial.gainsDb[0],
        })
        const handle = await play([tone])
        // Reaction time counts from the start of the slide.
        onset.current = handle.onsetAt(0) + tone.glide!.startAt * 1000
        return
      }
      const handle = await play(
        tonePair(trial.referenceHz, trial.targetHz, t, { gainDb: trial.gainsDb }),
      )
      onset.current = handle.onsetAt(1)
    },
    [play],
  )

  const present = useCallback(
    (s: DiscrimState) => {
      setFeedback(null)
      accepting.current = true
      void playTrial(s.current, s.timbre)
    },
    [playTrial],
  )

  const begin = () => {
    const s = startDiscrim(mode, timbre, a4Hz, defaultRng, saved?.staircase)
    setState(s)
    setAnswered(0)
    present(s)
  }

  const finish = () => {
    window.clearTimeout(timer.current)
    stop()
    setState(null)
    setFeedback(null)
  }

  const next = () => {
    if (!state || !feedback) return
    window.clearTimeout(timer.current)
    present(state)
  }

  const respond = (answer: DiscrimAnswer) => {
    if (!state || !accepting.current) return
    accepting.current = false
    const step = answerDiscrim(state, answer, defaultRng)
    const { trial } = step
    const db = getDatabase()
    void recordTrial({
      module: 'discrim',
      exerciseType: state.mode,
      timbre: state.timbre,
      referenceHz: trial.referenceHz,
      targetHz: trial.targetHz,
      deviationCents: trial.deviationCents,
      correctAnswer: trial.correctAnswer,
      userAnswer: answer,
      isCorrect: step.correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: step.levelCents,
    })
    void saveSkillState(db, skillKey(state.mode, state.timbre), {
      currentDeltaCents: step.state.staircase.level,
      staircase: step.state.staircase,
    })
    setState(step.state)
    setFeedback(step)
    setAnswered((n) => n + 1)
    if (step.correct) {
      timer.current = window.setTimeout(() => present(step.state), AUTO_NEXT_MS)
    }
  }

  const replay = () => {
    if (!state) return
    const trial = feedback ? feedback.trial : state.current
    void playTrial(trial, state.timbre)
  }

  const exaggerate = () => {
    if (!state || !feedback || feedback.trial.catch) return
    window.clearTimeout(timer.current)
    void play(exaggeratedTones(feedback.trial, state.timbre))
  }

  const buttons = state ? ANSWERS[state.mode] : ANSWERS[mode]
  useHotkeys(
    {
      [buttons[0].key]: () => respond(buttons[0].answer),
      [buttons[1].key]: () => respond(buttons[1].answer),
      ' ': replay,
      e: exaggerate,
      Enter: next,
    },
    state !== null,
  )

  if (state) {
    const accuracy = recentAccuracy(state)
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Phân biệt" tier={1} />
        <StatStrip
          stats={[
            { label: 'Lượt trong buổi', value: String(answered) },
            {
              label: 'Đúng (20 lượt gần nhất)',
              value: accuracy === null ? '–' : formatPercent(accuracy),
            },
            { label: 'Độ lệch hiện tại (cent)', value: formatCents(state.staircase.level) },
          ]}
        />
        <Glass className="p-6 sm:p-8">
          <div className="min-h-14 text-center" aria-live="polite">
            {feedback ? (
              <>
                <p
                  className={`text-lg font-semibold ${feedback.correct ? 'text-in-tune' : 'text-sharp'}`}
                >
                  {feedback.correct ? 'Đúng' : 'Chưa đúng'}
                </p>
                <p className="text-ivory-dim">{describeTrial(feedback.trial)}</p>
              </>
            ) : (
              <p className="pt-3 text-lg">{QUESTION[state.mode]}</p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {buttons.map((b) => (
              <button
                key={b.answer}
                type="button"
                className="btn btn--glass btn--answer"
                disabled={feedback !== null}
                onClick={() => respond(b.answer)}
              >
                <span aria-hidden="true">{b.icon}</span> {b.label}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn--glass" onClick={replay}>
              <RotateCcw aria-hidden="true" className="size-4" /> Nghe lại
            </button>
            {feedback && !feedback.trial.catch && (
              <button type="button" className="btn btn--glass" onClick={exaggerate}>
                <Maximize2 aria-hidden="true" className="size-4" /> Nghe phóng đại
              </button>
            )}
            {feedback && (
              <button type="button" className="btn btn--primary ml-auto" onClick={next}>
                Tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-ivory-faint">
            Phím {state.mode === 'same-different' ? '← →' : '↑ ↓'} để trả lời, Space nghe lại, E
            nghe phóng đại, Enter sang lượt tiếp.
          </p>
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
        heading="Phân biệt"
        tier={1}
        summary="Cao hay thấp, giống hay khác: hai âm 600 ms cách nhau 400 ms. Trượt: một âm trượt nhẹ lên hoặc xuống, như khi chỉnh ngón trên dây. Độ lệch tự nhỏ dần khi bạn trả lời đúng, để luôn ở mức khoảng 79% đúng."
      />
      <div className="grid gap-3">
        <HeadphoneNotice />
        <Glass className="grid gap-6 p-6 sm:p-8">
          <Segmented<DiscrimMode>
            label="Kiểu bài"
            options={[
              { value: 'higher-lower', label: 'Cao hay thấp' },
              { value: 'same-different', label: 'Giống hay khác' },
              { value: 'glide', label: 'Trượt lên hay xuống' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Segmented
            label="Âm sắc"
            options={TIMBRES.map((t) => ({
              value: t,
              label:
                t === 'violin' && !unlock?.unlocked
                  ? `${TIMBRE_LABELS[t]} (khoá)`
                  : TIMBRE_LABELS[t],
              disabled: t === 'violin' && !unlock?.unlocked,
            }))}
            value={timbre}
            onChange={setTimbre}
          />
          {unlock && !unlock.unlocked && (
            <p className="-mt-3 text-sm text-ivory-dim">
              Âm violin mở khi ngưỡng với sóng sine dưới {VIOLIN_UNLOCK_CENTS} cent
              {unlock.bestSineCents !== undefined
                ? ` (tốt nhất hiện tại: ${formatCents(unlock.bestSineCents)} cent)`
                : ''}
              . Tập Cao hay thấp với sóng sine hoặc làm bài Đo ngưỡng.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" className="btn btn--primary" onClick={begin}>
              {saved ? 'Tập tiếp' : 'Bắt đầu'}
            </button>
            <p className="text-sm text-ivory-dim">
              {saved
                ? `Độ lệch hiện tại: ${formatCents(saved.currentDeltaCents)} cent`
                : 'Bắt đầu từ 50 cent'}
            </p>
          </div>
        </Glass>
      </div>
    </section>
  )
}
