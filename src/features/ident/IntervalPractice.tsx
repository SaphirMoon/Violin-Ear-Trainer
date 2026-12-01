import { useLiveQuery } from 'dexie-react-hooks'
import { RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { recordTrial } from '../../app/sessionStore'
import { getDatabase } from '../../db/db'
import { recentTrials } from '../../db/repo'
import { INTERVALS, type IntervalName } from '../../theory/intervals'
import { midiToHz } from '../../theory/pitch'
import { correctedReactionMs } from '../../training/discrimination'
import {
  DIRECTION_LABELS,
  intervalTones,
  makeIntervalTrial,
  shortIntervalName,
  type IntervalDirection,
  type IntervalTrial,
} from '../../training/intervalId'
import { defaultRng } from '../../training/rng'
import { itemWeights } from '../../training/spaced'
import { formatPercent } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useTonePlayer } from '../shared/useTonePlayer'

const AUTO_NEXT_MS = 900
/** Keys for up to 12 answer buttons: 1–9, 0, -, =. */
const ANSWER_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=']

interface Result {
  trial: IntervalTrial
  answer: IntervalName
  correct: boolean
}

/** FR-ID-03: name the interval; intervals often missed come back more often (FR-ID-05). */
export function IntervalPractice({
  intervals,
  direction,
  a4Hz,
  outputLatencyMs,
  onExit,
}: {
  intervals: readonly IntervalName[]
  direction: IntervalDirection
  a4Hz: number
  outputLatencyMs: number
  onExit: () => void
}) {
  const history = useLiveQuery(() => recentTrials(getDatabase(), 'ident'), [])
  const [trial, setTrial] = useState<IntervalTrial | null>(null)
  const [feedback, setFeedback] = useState<Result | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  const weights = useCallback(() => {
    const past = (history ?? [])
      .filter((t) => t.exerciseType.startsWith('interval-') && t.interval)
      .reverse()
      .map((t) => ({ item: t.interval!, correct: t.isCorrect }))
    return itemWeights(intervals, past)
  }, [history, intervals])

  const present = useCallback(
    async (t: IntervalTrial) => {
      setTrial(t)
      setFeedback(null)
      accepting.current = true
      const tones = intervalTones(t, 'violin', a4Hz)
      const handle = await play(tones)
      onset.current = handle.onsetAt(tones.length - 1)
    },
    [a4Hz, play],
  )

  const started = useRef(false)
  useEffect(() => {
    if (started.current || history === undefined) return
    started.current = true
    void present(makeIntervalTrial(intervals, direction, defaultRng, weights()))
  }, [history, intervals, direction, present, weights])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const next = (previous?: IntervalName) => {
    window.clearTimeout(timer.current)
    void present(makeIntervalTrial(intervals, direction, defaultRng, weights(), previous))
  }

  const respond = (answer: IntervalName) => {
    if (!trial || !accepting.current) return
    accepting.current = false
    const correct = answer === trial.interval
    void recordTrial({
      module: 'ident',
      exerciseType: `interval-${trial.direction}`,
      timbre: 'violin',
      interval: trial.interval,
      referenceHz: midiToHz(trial.lowMidi, a4Hz),
      targetHz: midiToHz(trial.highMidi, a4Hz),
      deviationCents: 0,
      correctAnswer: trial.interval,
      userAnswer: answer,
      isCorrect: correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: 0,
    })
    const result = { trial, answer, correct }
    setFeedback(result)
    setResults((r) => [...r, result])
    if (correct) timer.current = window.setTimeout(() => next(trial.interval), AUTO_NEXT_MS)
  }

  const replay = () => {
    if (trial) void play(intervalTones(trial, 'violin', a4Hz))
  }

  /** The chosen interval, then the right one, from the same lower note. */
  const compare = () => {
    if (!trial || !feedback || feedback.correct) return
    window.clearTimeout(timer.current)
    const chosen = {
      ...trial,
      interval: feedback.answer,
      highMidi: trial.lowMidi + INTERVALS[feedback.answer].semitones,
    }
    const a = intervalTones(chosen, 'violin', a4Hz)
    const b = intervalTones(trial, 'violin', a4Hz).map((t) => ({
      ...t,
      offset: (t.offset ?? 0) + 2.4,
    }))
    void play([...a, ...b])
  }

  const exit = () => {
    window.clearTimeout(timer.current)
    stop()
    onExit()
  }

  const bindings: Record<string, () => void> = {
    ' ': replay,
    c: compare,
    Enter: () => feedback && next(trial?.interval),
  }
  intervals.forEach((i, idx) => {
    const key = ANSWER_KEYS[idx]
    if (key) bindings[key] = () => respond(i)
  })
  useHotkeys(bindings)

  const correctCount = results.filter((r) => r.correct).length
  return (
    <>
      <StatStrip
        stats={[
          { label: 'Lượt trong buổi', value: String(results.length) },
          {
            label: 'Đúng',
            value: results.length ? formatPercent(correctCount / results.length) : '–',
          },
          { label: 'Kiểu nghe', value: DIRECTION_LABELS[direction] },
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
              <p className="text-ivory-dim">
                {feedback.correct
                  ? `${INTERVALS[feedback.trial.interval].label}.`
                  : `Đó là ${INTERVALS[feedback.trial.interval].label.toLowerCase()}, bạn chọn ${INTERVALS[feedback.answer].label.toLowerCase()}.`}
              </p>
            </>
          ) : (
            <p className="pt-3 text-lg">Hai nốt vừa phát cách nhau quãng mấy?</p>
          )}
        </div>
        <div className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {intervals.map((i, idx) => {
            const isAnswer = feedback && i === feedback.trial.interval
            const isWrongPick = feedback && !feedback.correct && i === feedback.answer
            return (
              <button
                key={i}
                type="button"
                className={
                  'btn btn--glass btn--answer flex-col gap-0 px-2 ' +
                  (isAnswer ? 'ring-2 ring-in-tune' : isWrongPick ? 'ring-2 ring-sharp' : '')
                }
                disabled={feedback !== null}
                onClick={() => respond(i)}
                aria-label={INTERVALS[i].label}
              >
                <span className="text-lg">{shortIntervalName(i)}</span>
                <span className="text-xs font-medium text-ivory-faint">
                  phím {ANSWER_KEYS[idx]}
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn--glass" onClick={replay}>
            <RotateCcw aria-hidden="true" className="size-4" /> Nghe lại
          </button>
          {feedback && !feedback.correct && (
            <button type="button" className="btn btn--glass" onClick={compare}>
              So sánh hai quãng
            </button>
          )}
          {feedback && (
            <button
              type="button"
              className="btn btn--primary ml-auto"
              onClick={() => next(trial?.interval)}
            >
              Tiếp
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-ivory-faint">
          Phím số để trả lời, Space nghe lại, C so sánh, Enter sang lượt tiếp.
        </p>
      </Glass>
      <button type="button" className="btn btn--glass mt-4" onClick={exit}>
        Kết thúc buổi
      </button>
    </>
  )
}
