import { Lock, Music, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { recordTrial } from '../../app/sessionStore'
import { DEGREES, KEYS, KEY_ORDER, degreeToMidi, type Degree, type KeyId } from '../../theory/keys'
import type { NoteNaming } from '../../theory/notes'
import { midiToHz } from '../../theory/pitch'
import { correctedReactionMs } from '../../training/discrimination'
import {
  IDENT_KEYS,
  KEY_CONTEXT_LABELS,
  answerIdent,
  degreeName,
  identTones,
  makeIdentTrial,
  type IdentResult,
  type IdentTrial,
  type KeyContext,
} from '../../training/identification'
import { defaultRng } from '../../training/rng'
import { formatPercent } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'
import { useTonePlayer } from '../shared/useTonePlayer'

const AUTO_NEXT_MS = 900
const KEY_CONTEXTS: readonly KeyContext[] = ['arpeggio', 'cadence', 'drone']
const REPLAY_CONTEXT_LABELS: Record<KeyContext, string> = {
  arpeggio: 'Nghe lại rải hợp âm',
  cadence: 'Nghe lại hợp âm',
  drone: 'Nghe lại chủ âm',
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
  const [key, setKey] = useState<KeyId>('G')
  const [context, setContext] = useState<KeyContext>('arpeggio')
  const [trial, setTrial] = useState<IdentTrial | null>(null)
  const [feedback, setFeedback] = useState<IdentResult | null>(null)
  const [results, setResults] = useState<IdentResult[]>([])
  const drone = useDrone(-10)
  const { play, stop } = useTonePlayer()
  const onset = useRef(0)
  const accepting = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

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
      accepting.current = true
      void playTrial(t, withContext)
    },
    [playTrial],
  )

  const begin = () => {
    setResults([])
    present(makeIdentTrial(key, defaultRng))
  }

  const next = () => {
    if (!trial || !feedback) return
    window.clearTimeout(timer.current)
    // Re-establish the key every few notes; in between only the note is played.
    present(makeIdentTrial(trial.key, defaultRng, trial.degree), results.length % 4 === 0)
  }

  const finish = () => {
    window.clearTimeout(timer.current)
    stop()
    drone.stop()
    setTrial(null)
    setFeedback(null)
  }

  const respond = (degree: Degree) => {
    if (!trial || !accepting.current) return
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
    setFeedback(result)
    setResults((r) => [...r, result])
    if (result.correct) {
      const t = trial
      timer.current = window.setTimeout(() => {
        present(makeIdentTrial(t.key, defaultRng, t.degree), (results.length + 1) % 4 === 0)
      }, AUTO_NEXT_MS)
    }
  }

  const replayNote = () => {
    if (trial) void playTrial(trial, false)
  }

  const replayContext = () => {
    if (trial) void playTrial(trial, true)
  }

  /** Plays the degree that was chosen, then the right one, over the same key. */
  const compare = () => {
    if (!trial || !feedback || feedback.correct) return
    window.clearTimeout(timer.current)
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
  for (const d of DEGREES) bindings[String(d)] = () => respond(d)
  useHotkeys(bindings, trial !== null)

  if (trial) {
    const correct = results.filter((r) => r.correct).length
    return (
      <section aria-labelledby="page-title">
        <PageHeader heading="Nhận diện" tier={3} />
        <StatStrip
          stats={[
            { label: 'Lượt trong buổi', value: String(results.length) },
            {
              label: 'Đúng',
              value: results.length ? formatPercent(correct / results.length) : '–',
            },
            { label: 'Giọng', value: KEYS[trial.key].label.split(' (')[0]! },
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
                    ? `Bậc ${trial.degree} (${degreeName(trial.key, trial.degree, noteNaming)}).`
                    : `Đó là bậc ${trial.degree} (${degreeName(trial.key, trial.degree, noteNaming)}), bạn chọn bậc ${feedback.answer} (${degreeName(trial.key, feedback.answer, noteNaming)}).`}
                </p>
              </>
            ) : (
              <p className="pt-3 text-lg">Nốt vừa phát là bậc mấy trong giọng?</p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {DEGREES.map((d) => {
              const isAnswer = feedback && d === trial.degree
              const isWrongPick = feedback && !feedback.correct && d === feedback.answer
              return (
                <button
                  key={d}
                  type="button"
                  className={
                    'btn btn--glass btn--answer flex-col gap-0 px-2 ' +
                    (isAnswer ? 'ring-2 ring-in-tune' : isWrongPick ? 'ring-2 ring-sharp' : '')
                  }
                  disabled={feedback !== null}
                  onClick={() => respond(d)}
                  aria-label={`Bậc ${d}, ${degreeName(trial.key, d, noteNaming)}`}
                >
                  <span className="display-number text-2xl">{d}</span>
                  <span className="text-xs font-medium text-ivory-dim">
                    {degreeName(trial.key, d, noteNaming)}
                  </span>
                </button>
              )
            })}
          </div>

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
                So sánh hai bậc
              </button>
            )}
            {feedback && (
              <button type="button" className="btn btn--primary ml-auto" onClick={next}>
                Tiếp
              </button>
            )}
          </div>
          <p className="mt-4 text-sm text-ivory-faint">
            Phím 1–7 để trả lời. Space nghe lại nốt, K nghe lại giọng, C so sánh, Enter sang lượt
            tiếp.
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
        summary="App cho tai bạn nghe chủ âm của giọng trước, rồi phát một nốt. Bạn chọn nốt đó là bậc mấy (1 đến 7)."
      />
      <KeyContextExplainer keyId={key} naming={noteNaming} />
      <Glass className="grid gap-6 p-6 sm:p-8">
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
        <div>
          <button type="button" className="btn btn--primary" onClick={begin}>
            Bắt đầu
          </button>
        </div>
      </Glass>
    </section>
  )
}
