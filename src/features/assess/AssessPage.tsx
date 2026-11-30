import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { hrefFor } from '../../app/routes'
import { useSettings } from '../../app/settingsStore'
import { recordTrial } from '../../app/sessionStore'
import { tonePair } from '../../audio/synth'
import { TIMBRE_LABELS, type Timbre } from '../../audio/timbres'
import { getDatabase } from '../../db/db'
import { addAssessment, listAssessments } from '../../db/repo'
import type { AssessmentRecord } from '../../db/schema'
import { REGISTERS, REGISTER_ORDER, type RegisterId } from '../../theory/ranges'
import {
  answerAssessment,
  assessmentProgress,
  assessmentResult,
  startAssessment,
  thresholdBand,
  type AssessmentResult,
  type AssessmentState,
} from '../../training/assessment'
import { correctedReactionMs, type PitchDirection } from '../../training/discrimination'
import { reassessment } from '../../training/milestones'
import { defaultRng } from '../../training/rng'
import { Glass } from '../../ui/Glass'
import { HeadphoneNotice } from '../../ui/HeadphoneNotice'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StaircaseChart } from '../../ui/StaircaseChart'
import { useHotkeys } from '../../ui/useHotkeys'
import { useTonePlayer } from '../shared/useTonePlayer'

const ASSESS_TIMBRES: readonly Timbre[] = ['sine', 'violin']
/** Pause between answering and the next pair, long enough to read the feedback. */
const NEXT_DELAY_MS = 450

type Phase =
  | { kind: 'setup' }
  | { kind: 'running'; state: AssessmentState }
  | { kind: 'done'; state: AssessmentState; result: AssessmentResult; previous?: AssessmentRecord }

function latestFor(records: AssessmentRecord[] | undefined, timbre: Timbre, register: RegisterId) {
  return records?.filter((r) => r.timbre === timbre && r.register === register).at(-1)
}

function formatCents(c: number) {
  return c < 10 ? c.toFixed(1) : Math.round(c).toString()
}

function formatDate(ms: number) {
  return new Date(ms).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })
}

export function AssessPage() {
  const { a4Hz, outputLatencyMs } = useSettings((s) => s.settings)
  const [timbre, setTimbre] = useState<Timbre>('sine')
  const [register, setRegister] = useState<RegisterId>('A4-E5')
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' })
  const [feedback, setFeedback] = useState<boolean | null>(null)
  const records = useLiveQuery(() => listAssessments(getDatabase()), [])
  const reassess = reassessment(records ?? [])
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const nextTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(nextTimer.current), [])

  const playTrial = useCallback(
    async (state: AssessmentState) => {
      const t = state.current
      const handle = await play(
        tonePair(t.referenceHz, t.targetHz, state.timbre, { gainDb: t.gainsDb }),
      )
      onset.current = handle.onsetAt(1)
      accepting.current = true
    },
    [play],
  )

  const begin = () => {
    const state = startAssessment(timbre, register, a4Hz, defaultRng)
    setFeedback(null)
    setPhase({ kind: 'running', state })
    void playTrial(state)
  }

  const respond = (response: PitchDirection) => {
    if (phase.kind !== 'running' || !accepting.current) return
    accepting.current = false
    const step = answerAssessment(phase.state, response, defaultRng)
    const { trial } = step
    void recordTrial({
      module: 'assess',
      exerciseType: 'higher-lower',
      timbre: phase.state.timbre,
      referenceHz: trial.referenceHz,
      targetHz: trial.targetHz,
      deviationCents: trial.deviationCents,
      correctAnswer: trial.answer,
      userAnswer: response,
      isCorrect: step.correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: step.levelCents,
    })
    setFeedback(step.correct)

    if (step.done) {
      stop()
      const result = assessmentResult(step.state)
      const previous = latestFor(records, step.state.timbre, step.state.register)
      void addAssessment(getDatabase(), {
        timbre: step.state.timbre,
        register: step.state.register,
        ...result,
      })
      setPhase({ kind: 'done', state: step.state, result, previous })
      return
    }
    setPhase({ kind: 'running', state: step.state })
    nextTimer.current = window.setTimeout(() => {
      setFeedback(null)
      void playTrial(step.state)
    }, NEXT_DELAY_MS)
  }

  const replay = () => {
    if (phase.kind === 'running' && accepting.current) void playTrial(phase.state)
  }

  useHotkeys(
    { ArrowUp: () => respond('higher'), ArrowDown: () => respond('lower'), ' ': replay },
    phase.kind === 'running',
  )

  if (phase.kind === 'running') {
    const progress = assessmentProgress(phase.state)
    return (
      <section aria-labelledby="page-title">
        <PageHeader
          heading="Đo ngưỡng"
          summary={`${TIMBRE_LABELS[phase.state.timbre]}, vùng ${REGISTERS[phase.state.register].label}`}
        />
        <div
          className="mb-6 h-1.5 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Tiến độ bài đo"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-amber transition-[width] duration-300"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <Glass className="p-6 sm:p-8">
          <p className="text-center text-lg" aria-live="polite">
            {feedback === null ? (
              <>Lượt {phase.state.staircase.trials.length + 1}. Âm thứ hai cao hơn hay thấp hơn?</>
            ) : feedback ? (
              <span className="font-semibold text-in-tune">Đúng</span>
            ) : (
              <span className="font-semibold text-sharp">Chưa đúng</span>
            )}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="btn btn--glass btn--answer"
              onClick={() => respond('lower')}
            >
              <ArrowDown aria-hidden="true" className="size-6" /> Thấp hơn
            </button>
            <button
              type="button"
              className="btn btn--glass btn--answer"
              onClick={() => respond('higher')}
            >
              <ArrowUp aria-hidden="true" className="size-6" /> Cao hơn
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" className="btn btn--glass" onClick={replay}>
              <RotateCcw aria-hidden="true" className="size-4" /> Nghe lại
            </button>
            <p className="text-sm text-ivory-faint">Phím ↑ ↓ để trả lời, Space để nghe lại</p>
          </div>
        </Glass>
      </section>
    )
  }

  if (phase.kind === 'done') {
    const { result, previous, state } = phase
    return (
      <section aria-labelledby="page-title">
        <PageHeader
          heading="Kết quả đo"
          summary={`${TIMBRE_LABELS[state.timbre]}, vùng ${REGISTERS[state.register].label}, ${result.trialCount} lượt`}
        />
        <Glass className="p-6 sm:p-8">
          <p className="flex items-baseline gap-2">
            <span className="display-number text-[4rem] leading-none font-semibold">
              {formatCents(result.thresholdCents)}
            </span>
            <span className="text-lg text-ivory-dim">cent</span>
          </p>
          <p className="mt-2 font-medium">{thresholdBand(result.thresholdCents)}</p>
          {previous && (
            <p className="mt-1 text-sm text-ivory-dim">
              Lần trước ({formatDate(previous.createdAt)}): {formatCents(previous.thresholdCents)}{' '}
              cent
            </p>
          )}
          <div className="mt-6">
            <StaircaseChart
              trials={state.staircase.trials}
              thresholdCents={result.thresholdCents}
            />
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ivory-dim">
            Một lần đo có sai số khoảng ±25%. Đo thêm một lần rồi lấy trung bình sẽ đáng tin hơn.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="btn btn--primary" onClick={begin}>
              Đo thêm một lần
            </button>
            <button
              type="button"
              className="btn btn--glass"
              onClick={() => setPhase({ kind: 'setup' })}
            >
              Đổi âm sắc hoặc vùng
            </button>
            <a href={hrefFor('home')} className="btn btn--glass">
              Về trang chủ
            </a>
          </div>
        </Glass>
      </section>
    )
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Đo ngưỡng"
        summary="Hai âm phát liên tiếp, bạn chọn âm thứ hai cao hơn hay thấp hơn. Độ lệch bắt đầu từ 50 cent và nhỏ dần khi bạn trả lời đúng. Mất khoảng 2 phút."
      />
      <div className="grid gap-3">
        {reassess.due && (
          <Glass variant="card" className="p-4 ring-2 ring-amber" role="status">
            <p className="text-sm text-ivory-dim">
              <span className="font-semibold text-ivory">Đến lúc đo lại.</span> Lần đo gần nhất cách
              đây {reassess.daysSince} ngày. Đo cùng âm sắc và vùng như lần trước để so sánh; kết
              quả sẽ hiện kèm số của lần trước.
            </p>
          </Glass>
        )}
        <HeadphoneNotice />
        <Glass className="grid gap-6 p-6 sm:p-8">
          <Segmented
            label="Âm sắc"
            options={ASSESS_TIMBRES.map((t) => ({ value: t, label: TIMBRE_LABELS[t] }))}
            value={timbre}
            onChange={setTimbre}
          />
          <Segmented
            label="Vùng âm"
            options={REGISTER_ORDER.map((id) => ({ value: id, label: REGISTERS[id].label }))}
            value={register}
            onChange={setRegister}
          />
          <div>
            <button type="button" className="btn btn--primary" onClick={begin}>
              Bắt đầu đo
            </button>
          </div>
        </Glass>

        <Glass variant="card" className="p-5">
          <h2 className="font-semibold">Kết quả gần nhất</h2>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-ivory-faint">
                <th className="py-1.5 font-medium">Vùng</th>
                {ASSESS_TIMBRES.map((t) => (
                  <th key={t} className="py-1.5 text-right font-medium">
                    {TIMBRE_LABELS[t]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {REGISTER_ORDER.map((id) => (
                <tr key={id} className="border-t border-white/8">
                  <td className="py-2">{REGISTERS[id].label}</td>
                  {ASSESS_TIMBRES.map((t) => {
                    const r = latestFor(records, t, id)
                    return (
                      <td key={t} className="py-2 text-right tabular-nums">
                        {r ? (
                          `${formatCents(r.thresholdCents)} cent`
                        ) : (
                          <span className="text-ivory-faint">Chưa đo</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Glass>
      </div>
    </section>
  )
}
