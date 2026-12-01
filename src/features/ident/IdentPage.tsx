import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowDown, ArrowLeft, ArrowRight, Lock, Music, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { recordTrial } from '../../app/sessionStore'
import { getDatabase } from '../../db/db'
import { getSkillState, recentTrials, saveSkillState } from '../../db/repo'
import { DEGREES, KEYS, KEY_ORDER, degreeToMidi, type Degree, type KeyId } from '../../theory/keys'
import type { NoteNaming } from '../../theory/notes'
import { midiToHz } from '../../theory/pitch'
import { correctedReactionMs } from '../../training/discrimination'
import {
  IDENT_KEYS,
  IDENT_TUNE_STAIRCASE,
  KEY_CONTEXT_LABELS,
  answerIdent,
  answerIdentTune,
  degreeName,
  identTones,
  makeIdentTrial,
  makeIdentTuneTrial,
  type IdentTrial,
  type IdentTuneTrial,
  type KeyContext,
} from '../../training/identification'
import {
  DIRECTION_LABELS,
  INTERVAL_ID_SETS,
  type IntervalDirection,
  type IntervalSetId,
} from '../../training/intervalId'
import { judgementText, type Judgement } from '../../training/judgement'
import { defaultRng } from '../../training/rng'
import { itemWeights } from '../../training/spaced'
import { createStaircase, recordAnswer, type StaircaseState } from '../../training/staircase'
import { formatCents, formatPercent } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { JudgementLabel } from '../../ui/JudgementLabel'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'
import { useTonePlayer } from '../shared/useTonePlayer'
import { IntervalPractice } from './IntervalPractice'

const AUTO_NEXT_MS = 900
const TUNE_SKILL_KEY = 'ident:tune'
const KEY_CONTEXTS: readonly KeyContext[] = ['arpeggio', 'cadence', 'drone']
const REPLAY_CONTEXT_LABELS: Record<KeyContext, string> = {
  arpeggio: 'Nghe lại rải hợp âm',
  cadence: 'Nghe lại hợp âm',
  drone: 'Nghe lại chủ âm',
}

type Mode = 'degree' | 'degree-tune' | 'interval'

const MODE_LABELS: Record<Mode, string> = {
  degree: 'Bậc trong giọng',
  'degree-tune': 'Bậc + có phô không',
  interval: 'Quãng',
}

const JUDGE_KEYS: { judgement: Judgement; key: string; icon: typeof ArrowLeft; tone: string }[] = [
  { judgement: 'flat', key: 'ArrowLeft', icon: ArrowLeft, tone: 'text-flat' },
  { judgement: 'in-tune', key: 'ArrowDown', icon: ArrowDown, tone: 'text-in-tune' },
  { judgement: 'sharp', key: 'ArrowRight', icon: ArrowRight, tone: 'text-sharp' },
]

interface Feedback {
  trial: IdentTrial
  answer: Degree
  correct: boolean
  /** Degree-plus-tuning only. */
  judgement?: Judgement
  degreeCorrect?: boolean
  tuneCorrect?: boolean
}

/** Answers "why play chords first?" (user feedback after the MVP). */
function KeyContextExplainer({ keyId, naming }: { keyId: KeyId; naming: NoteNaming }) {
  const n = (d: Degree) => degreeName(keyId, d, naming)
  return (
    <Glass variant="card" className="mb-4 p-5">
      <details>
        <summary className="cursor-pointer font-semibold">
          Bậc là gì, vì sao phải nghe giọng trước?
        </summary>
        <div className="mt-3 grid gap-2 text-sm leading-relaxed text-ivory-dim">
          <p>
            Bậc là vị trí của nốt trong gam. Ở {KEYS[keyId].label}: {n(1)} là bậc 1 (chủ âm), {n(2)}{' '}
            bậc 2, {n(3)} bậc 3 … {n(7)} bậc 7.
          </p>
          <p>
            Cùng một nốt có thể là bậc khác nhau tuỳ giọng, và mỗi bậc có "cảm giác" riêng so với
            chủ âm: bậc 1 nghe như về nhà, bậc 7 nghe như muốn đi tiếp lên chủ âm. Vì vậy tai cần
            biết chủ âm trước khi đoán.
          </p>
          <p>
            <span className="font-medium text-ivory">Rải hợp âm 1–3–5–8</span>: chơi lần lượt {n(1)}
            , {n(3)}, {n(5)} rồi {n(1)} cao hơn một quãng 8. Dễ nghe nhất nếu chưa quen hợp âm.
          </p>
          <p>
            <span className="font-medium text-ivory">Hợp âm I–IV–V–I</span>: hợp âm là nhiều nốt
            vang cùng lúc. Chuỗi bốn hợp âm này là cách quen thuộc nhất để "chốt" giọng.
          </p>
          <p>
            <span className="font-medium text-ivory">Âm nền chủ âm</span>: nốt {n(1)} vang liên tục,
            giống như kéo dây buông.
          </p>
          <p>Mẹo: hát thầm từ chủ âm đi lên từng bậc tới nốt vừa nghe rồi đếm.</p>
        </div>
      </details>
    </Glass>
  )
}

export function IdentPage() {
  const { a4Hz, noteNaming, outputLatencyMs } = useSettings((s) => s.settings)
  const [mode, setMode] = useState<Mode>('degree')
  const [key, setKey] = useState<KeyId>('G')
  const [context, setContext] = useState<KeyContext>('arpeggio')
  const [intervalSet, setIntervalSet] = useState<IntervalSetId>('basic')
  const [direction, setDirection] = useState<IntervalDirection>('up')
  const [intervalRun, setIntervalRun] = useState(false)
  const [running, setRunning] = useState<Mode | null>(null)
  const [trial, setTrial] = useState<IdentTrial | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [results, setResults] = useState<Feedback[]>([])
  const [pendingDegree, setPendingDegree] = useState<Degree | null>(null)
  const [pendingJudgement, setPendingJudgement] = useState<Judgement | null>(null)
  const [tuneStair, setTuneStair] = useState<StaircaseState>(() =>
    createStaircase(IDENT_TUNE_STAIRCASE),
  )
  const history = useLiveQuery(() => recentTrials(getDatabase(), 'ident'), [])
  const drone = useDrone(-10)
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  /** FR-ID-05: degrees answered wrongly come back more often. */
  const degreeWeights = () =>
    itemWeights(
      DEGREES,
      (history ?? [])
        .filter((t) => t.exerciseType.startsWith('degree') && t.degree)
        .reverse()
        .map((t) => ({ item: t.degree as Degree, correct: t.isCorrect })),
    )

  const makeTrial = (forMode: Mode, k: KeyId, previous?: Degree, stair = tuneStair): IdentTrial =>
    forMode === 'degree-tune'
      ? makeIdentTuneTrial(k, stair.level, context, a4Hz, defaultRng, previous, degreeWeights())
      : makeIdentTrial(k, defaultRng, previous, degreeWeights())

  const playTrial = useCallback(
    async (t: IdentTrial, withContext = true) => {
      if (context === 'drone') await drone.play([midiToHz(t.tonicMidi, a4Hz)], 'complex')
      const { tones, targetIndex } = identTones(t, context, a4Hz, { includeContext: withContext })
      const handle = await play(tones)
      onset.current = handle.onsetAt(targetIndex)
    },
    [a4Hz, context, drone, play],
  )

  const present = useCallback(
    (t: IdentTrial, withContext = true) => {
      setTrial(t)
      setFeedback(null)
      setPendingDegree(null)
      setPendingJudgement(null)
      accepting.current = true
      void playTrial(t, withContext)
    },
    [playTrial],
  )

  const begin = async () => {
    if (mode === 'interval') {
      setIntervalRun(true)
      return
    }
    let stair = tuneStair
    if (mode === 'degree-tune') {
      const saved = await getSkillState(getDatabase(), TUNE_SKILL_KEY)
      stair = saved?.staircase ?? createStaircase(IDENT_TUNE_STAIRCASE)
      setTuneStair(stair)
    }
    setResults([])
    setRunning(mode)
    present(makeTrial(mode, key, undefined, stair))
  }

  const advance = (from: IdentTrial, count: number, stair = tuneStair) => {
    // Re-establish the key every few notes; in between only the note is played.
    present(makeTrial(running ?? 'degree', from.key, from.degree, stair), count % 4 === 0)
  }

  const next = () => {
    if (!trial || !feedback) return
    window.clearTimeout(timer.current)
    advance(trial, results.length)
  }

  const finish = () => {
    window.clearTimeout(timer.current)
    stop()
    drone.stop()
    setTrial(null)
    setFeedback(null)
    setRunning(null)
  }

  const conclude = (fb: Feedback, stair = tuneStair) => {
    setFeedback(fb)
    setResults((r) => [...r, fb])
    if (fb.correct) {
      const t = fb.trial
      const count = results.length + 1
      timer.current = window.setTimeout(() => advance(t, count, stair), AUTO_NEXT_MS)
    }
  }

  const respond = (degree: Degree) => {
    if (!trial || !accepting.current || running !== 'degree') return
    accepting.current = false
    const result = answerIdent(trial, degree)
    void recordTrial({
      module: 'ident',
      exerciseType: `degree-${context}`,
      timbre: 'violin',
      referenceHz: midiToHz(trial.tonicMidi, a4Hz),
      targetHz: midiToHz(trial.midi, a4Hz),
      deviationCents: 0,
      degree: trial.degree,
      correctAnswer: String(trial.degree),
      userAnswer: String(degree),
      isCorrect: result.correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: 0,
    })
    conclude({ trial, answer: degree, correct: result.correct })
  }

  /** FR-ID-04: choosing both parts (in any order) submits the answer. */
  const submitTune = (degree: Degree, judgement: Judgement) => {
    if (!trial || !accepting.current) return
    accepting.current = false
    const t = trial as IdentTuneTrial
    const result = answerIdentTune(t, degree, judgement)
    const stair = recordAnswer(tuneStair, result.tuneCorrect)
    setTuneStair(stair)
    void saveSkillState(getDatabase(), TUNE_SKILL_KEY, {
      currentDeltaCents: stair.level,
      staircase: stair,
    })
    void recordTrial({
      module: 'ident',
      exerciseType: `degree-tune-${context}`,
      timbre: 'violin',
      referenceHz: t.referenceHz,
      targetHz: t.targetHz,
      deviationCents: t.offsetCents,
      degree: t.degree,
      correctAnswer: `${t.degree}|${t.correctJudgement}`,
      userAnswer: `${degree}|${judgement}`,
      isCorrect: result.correct,
      reactionMs: correctedReactionMs(performance.now() - onset.current, outputLatencyMs),
      staircaseLevel: tuneStair.level,
    })
    conclude({ trial, answer: degree, judgement, ...result }, stair)
  }

  const pickDegree = (d: Degree) => {
    if (running === 'degree') return respond(d)
    if (running !== 'degree-tune' || feedback) return
    setPendingDegree(d)
    if (pendingJudgement) submitTune(d, pendingJudgement)
  }

  const pickJudgement = (j: Judgement) => {
    if (running !== 'degree-tune' || feedback) return
    setPendingJudgement(j)
    if (pendingDegree) submitTune(pendingDegree, j)
  }

  const replayNote = () => {
    if (trial) void playTrial(trial, false)
  }

  const replayContext = () => {
    if (trial) void playTrial(trial, true)
  }

  /** Wrong degree: chosen then right degree. Wrong tuning only: as played, then in tune. */
  const compare = () => {
    if (!trial || !feedback || feedback.correct) return
    window.clearTimeout(timer.current)
    const tune = running === 'degree-tune' ? (trial as IdentTuneTrial) : null
    if (tune && feedback.degreeCorrect) {
      void play([
        { hz: tune.targetHz, duration: 1, timbre: 'violin', offset: 0 },
        { hz: tune.referenceHz, duration: 1, timbre: 'violin', offset: 1.4 },
      ])
      return
    }
    const chosenMidi = degreeToMidi(feedback.answer, trial.tonicMidi)
    void play([
      { hz: midiToHz(chosenMidi, a4Hz), duration: 1, timbre: 'violin', offset: 0 },
      { hz: midiToHz(trial.midi, a4Hz), duration: 1, timbre: 'violin', offset: 1.4 },
    ])
  }

  const bindings: Record<string, () => void> = {
    ' ': replayNote,
    k: replayContext,
    c: compare,
    Enter: next,
  }
  for (const d of DEGREES) bindings[String(d)] = () => pickDegree(d)
  if (running === 'degree-tune') {
    for (const j of JUDGE_KEYS) bindings[j.key] = () => pickJudgement(j.judgement)
  }
  useHotkeys(bindings, trial !== null)

  if (intervalRun) {
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Nhận diện" tier={3} />
        <IntervalPractice
          intervals={INTERVAL_ID_SETS[intervalSet].intervals}
          direction={direction}
          a4Hz={a4Hz}
          outputLatencyMs={outputLatencyMs}
          onExit={() => setIntervalRun(false)}
        />
      </section>
    )
  }

  if (trial && running) {
    const correct = results.filter((r) => r.correct).length
    const tune = running === 'degree-tune' ? (trial as IdentTuneTrial) : null
    const name = (d: Degree) => degreeName(trial.key, d, noteNaming)
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Nhận diện" tier={3} />
        <StatStrip
          stats={[
            { label: 'Lượt trong buổi', value: String(results.length) },
            {
              label: tune ? 'Đúng cả hai phần' : 'Đúng',
              value: results.length ? formatPercent(correct / results.length) : '–',
            },
            tune
              ? { label: 'Độ lệch phô (cent)', value: formatCents(tuneStair.level) }
              : { label: 'Giọng', value: KEYS[trial.key].label.split(' (')[0]! },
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
                {tune ? (
                  <p className="text-ivory-dim">
                    Bậc: {feedback.degreeCorrect ? 'đúng' : 'sai'}, đó là bậc {trial.degree} (
                    {name(trial.degree)}). Cao độ: {feedback.tuneCorrect ? 'đúng' : 'sai'}, nốt{' '}
                    {tune.offsetCents === 0
                      ? 'đúng'
                      : `${judgementText(tune.correctJudgement)} ${formatCents(tune.offsetCents)} cent`}
                    .
                  </p>
                ) : (
                  <p className="text-ivory-dim">
                    {feedback.correct
                      ? `Bậc ${trial.degree} (${name(trial.degree)}).`
                      : `Đó là bậc ${trial.degree} (${name(trial.degree)}), bạn chọn bậc ${feedback.answer} (${name(feedback.answer)}).`}
                  </p>
                )}
              </>
            ) : (
              <p className="pt-3 text-lg">
                {tune
                  ? 'Nốt vừa phát là bậc mấy, và có phô không?'
                  : 'Nốt vừa phát là bậc mấy trong giọng?'}
              </p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DEGREES.map((d) => {
              const isAnswer = feedback && d === trial.degree
              const isWrongPick =
                feedback && feedback.answer !== trial.degree && d === feedback.answer
              const isPending = !feedback && pendingDegree === d
              return (
                <button
                  key={d}
                  type="button"
                  className={
                    'btn btn--glass btn--answer flex-col gap-0 px-2 ' +
                    (isAnswer
                      ? 'ring-2 ring-in-tune'
                      : isWrongPick
                        ? 'ring-2 ring-sharp'
                        : isPending
                          ? 'ring-2 ring-amber'
                          : '')
                  }
                  disabled={feedback !== null}
                  aria-pressed={tune ? isPending : undefined}
                  onClick={() => pickDegree(d)}
                  aria-label={`Bậc ${d}, ${name(d)}`}
                >
                  <span className="display-number text-2xl">{d}</span>
                  <span className="text-xs font-medium text-ivory-dim">{name(d)}</span>
                </button>
              )
            })}
          </div>

          {tune && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {JUDGE_KEYS.map(({ judgement, icon: Icon, tone }) => (
                <button
                  key={judgement}
                  type="button"
                  className={
                    'btn btn--glass btn--answer flex-col gap-1 ' +
                    (!feedback && pendingJudgement === judgement ? 'ring-2 ring-amber' : '')
                  }
                  disabled={feedback !== null}
                  aria-pressed={pendingJudgement === judgement}
                  onClick={() => pickJudgement(judgement)}
                >
                  <Icon aria-hidden="true" className={`size-5 ${tone}`} />
                  <JudgementLabel judgement={judgement} />
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn--glass" onClick={replayNote}>
              <RotateCcw aria-hidden="true" className="size-4" /> Nghe lại nốt
            </button>
            <button type="button" className="btn btn--glass" onClick={replayContext}>
              <Music aria-hidden="true" className="size-4" />
              {REPLAY_CONTEXT_LABELS[context]}
            </button>
            {feedback && !feedback.correct && (
              <button type="button" className="btn btn--glass" onClick={compare}>
                {tune && feedback.degreeCorrect ? 'Nghe lệch rồi đúng' : 'So sánh hai bậc'}
              </button>
            )}
            {feedback && (
              <button type="button" className="btn btn--primary ml-auto" onClick={next}>
                Tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-ivory-faint">
            {tune
              ? 'Phím 1–7 chọn bậc, ← ↓ → chọn non / đúng / già (chọn đủ hai phần là chấm). '
              : 'Phím 1–7 để trả lời. '}
            Space nghe lại nốt, K nghe lại giọng, C so sánh, Enter sang lượt tiếp.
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
        heading="Nhận diện"
        tier={3}
        summary="Đoán bậc của nốt trong giọng sau khi nghe chủ âm, vừa đoán bậc vừa nghe phô, hoặc đoán quãng giữa hai nốt."
      />
      {mode !== 'interval' && <KeyContextExplainer keyId={key} naming={noteNaming} />}
      <Glass className="grid gap-6 p-6 sm:p-8">
        <Segmented<Mode>
          label="Kiểu bài"
          options={(Object.keys(MODE_LABELS) as Mode[]).map((m) => ({
            value: m,
            label: MODE_LABELS[m],
          }))}
          value={mode}
          onChange={setMode}
        />
        {mode === 'interval' ? (
          <>
            <Segmented<IntervalSetId>
              label="Bộ quãng"
              options={(Object.keys(INTERVAL_ID_SETS) as IntervalSetId[]).map((s) => ({
                value: s,
                label: INTERVAL_ID_SETS[s].label,
              }))}
              value={intervalSet}
              onChange={setIntervalSet}
            />
            <Segmented<IntervalDirection>
              label="Cách phát"
              options={(Object.keys(DIRECTION_LABELS) as IntervalDirection[]).map((d) => ({
                value: d,
                label: DIRECTION_LABELS[d],
              }))}
              value={direction}
              onChange={setDirection}
            />
          </>
        ) : (
          <>
            <div>
              <p className="mb-2 text-sm text-ivory-dim">Giọng</p>
              <div className="flex flex-wrap gap-2">
                {KEY_ORDER.map((k) => {
                  const unlocked = IDENT_KEYS.includes(k)
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!unlocked}
                      aria-pressed={key === k}
                      onClick={() => setKey(k)}
                      className={
                        'btn min-h-11 px-4 text-sm ' +
                        (key === k ? 'btn--primary' : 'btn--glass') +
                        (unlocked ? '' : ' gap-1.5')
                      }
                    >
                      {!unlocked && <Lock aria-hidden="true" className="size-3.5" />}
                      {KEYS[k].label}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-xs text-ivory-faint">
                Đô, Fa, Si♭ trưởng và các giọng thứ mở ở bản sau.
              </p>
            </div>
            <Segmented<KeyContext>
              label="Xác lập giọng bằng"
              options={KEY_CONTEXTS.map((c) => ({ value: c, label: KEY_CONTEXT_LABELS[c] }))}
              value={context}
              onChange={setContext}
            />
            {mode === 'degree-tune' && (
              <p className="-mt-3 text-sm text-ivory-dim">
                Nốt có thể non, đúng hoặc già. Với âm nền chủ âm, "đúng" theo tỉ lệ thuần; với hợp
                âm hoặc rải hợp âm, theo bình quân.
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className="btn btn--primary" onClick={() => void begin()}>
            Bắt đầu
          </button>
          <p className="text-sm text-ivory-dim">Bậc hoặc quãng hay sai sẽ được hỏi nhiều hơn.</p>
        </div>
      </Glass>
    </section>
  )
}
