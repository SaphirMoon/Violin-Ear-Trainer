import { Check, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { recordTrial } from '../../app/sessionStore'
import type { Timbre } from '../../audio/timbres'
import { INTERVALS, type IntervalName } from '../../theory/intervals'
import { correctedReactionMs } from '../../training/discrimination'
import { beatsPerSecond } from '../../training/intonation'
import { judgementOf, judgementText } from '../../training/judgement'
import { defaultRng } from '../../training/rng'
import {
  SLIDER_GRADE_LABELS,
  SLIDER_RANGE_CENTS,
  gradeSlider,
  makeSliderTrial,
  sliderHz,
  sliderOffset,
  type SliderTrial,
} from '../../training/sliderTuning'
import { formatCents } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { StatStrip } from '../../ui/StatStrip'
import { useHotkeys } from '../../ui/useHotkeys'
import { useDrone } from '../shared/useDrone'

const GRADE_TONE = { excellent: 'text-in-tune', good: 'text-caution', off: 'text-sharp' } as const

function signed(c: number) {
  const r = Math.round(c * 10) / 10
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${formatCents(r)}`
}

/** FR-IN-05: tune the overlaid note against the drone with a slider, then see how close you got. */
export function SliderPractice({
  intervals,
  roots,
  timbre,
  a4Hz,
  outputLatencyMs,
  onExit,
}: {
  intervals: readonly IntervalName[]
  roots?: readonly number[]
  timbre: Timbre
  a4Hz: number
  outputLatencyMs: number
  onExit: () => void
}) {
  const [trial, setTrial] = useState<SliderTrial>(() =>
    makeSliderTrial(intervals, a4Hz, defaultRng, roots),
  )
  const [slider, setSlider] = useState(0)
  const [done, setDone] = useState<number | null>(null)
  const [errors, setErrors] = useState<number[]>([])
  const drone = useDrone(-8)
  const overlay = useDrone(-2)
  const startedAt = useRef(0)
  const previewTimer = useRef<number | undefined>(undefined)

  const start = useCallback(
    async (t: SliderTrial) => {
      await drone.play([t.droneHz], timbre)
      await overlay.play([sliderHz(t, 0)], timbre)
      startedAt.current = performance.now()
    },
    [drone, overlay, timbre],
  )

  // Start the first trial once; later trials start from next().
  const startRef = useRef(start)
  const firstTrial = useRef(trial)
  useLayoutEffect(() => {
    startRef.current = start
  })
  useEffect(() => {
    void startRef.current(firstTrial.current)
  }, [])

  useEffect(() => () => window.clearTimeout(previewTimer.current), [])

  const move = (value: number) => {
    if (done !== null) return
    const v = Math.max(-SLIDER_RANGE_CENTS, Math.min(SLIDER_RANGE_CENTS, value))
    setSlider(v)
    overlay.retune([sliderHz(trial, v)])
  }

  const finish = () => {
    if (done !== null) return
    const offset = sliderOffset(trial, slider)
    setDone(offset)
    setErrors((e) => [...e, Math.abs(offset)])
    void recordTrial({
      module: 'inton',
      exerciseType: `slider-${trial.interval}`,
      timbre,
      interval: trial.interval,
      referenceHz: trial.droneHz,
      targetHz: sliderHz(trial, slider),
      deviationCents: offset,
      correctAnswer: '0',
      userAnswer: offset.toFixed(1),
      isCorrect: gradeSlider(offset) !== 'off',
      reactionMs: correctedReactionMs(performance.now() - startedAt.current, outputLatencyMs),
      staircaseLevel: Math.abs(trial.startOffsetCents),
    })
  }

  const next = () => {
    if (done === null) return
    window.clearTimeout(previewTimer.current)
    const t = makeSliderTrial(intervals, a4Hz, defaultRng, roots)
    setTrial(t)
    setSlider(0)
    setDone(null)
    void start(t)
  }

  /** Plays the pure interval for 2.5 s, then returns to where the player stopped. */
  const previewInTune = () => {
    if (done === null) return
    window.clearTimeout(previewTimer.current)
    overlay.retune([trial.inTuneHz])
    previewTimer.current = window.setTimeout(() => overlay.retune([sliderHz(trial, slider)]), 2500)
  }

  const exit = () => {
    drone.stop()
    overlay.stop()
    onExit()
  }

  useHotkeys({
    ArrowLeft: () => move(slider - 1),
    ArrowRight: () => move(slider + 1),
    ArrowDown: () => move(slider - 5),
    ArrowUp: () => move(slider + 5),
    Enter: () => (done === null ? finish() : next()),
    c: previewInTune,
  })

  const name = INTERVALS[trial.interval].label
  const median = errors.length ? [...errors].sort((a, b) => a - b)[errors.length >> 1]! : null
  const beats = done !== null ? beatsPerSecond(trial, sliderHz(trial, slider), timbre) : null

  return (
    <>
      <StatStrip
        stats={[
          { label: 'Lượt trong buổi', value: String(errors.length) },
          { label: 'Sai số trung vị (cent)', value: median === null ? '–' : formatCents(median) },
          { label: 'Quãng', value: name.replace('Quãng ', '') },
        ]}
      />
      <Glass className="p-6 sm:p-8">
        <p className="text-center text-lg">
          {name} trên âm nền. Kéo thanh trượt tới khi hai âm hòa vào nhau, hết tiếng phách.
        </p>
        <div className="mt-8">
          <input
            type="range"
            min={-SLIDER_RANGE_CENTS}
            max={SLIDER_RANGE_CENTS}
            step={0.5}
            value={slider}
            disabled={done !== null}
            onChange={(e) => move(Number(e.target.value))}
            aria-label="Chỉnh cao độ nốt đè"
            className="h-10 w-full accent-amber"
          />
          <div className="mt-1 flex justify-between text-xs text-ivory-faint" aria-hidden="true">
            <span>thấp hơn ♭</span>
            <span>cao hơn ♯</span>
          </div>
        </div>

        {done !== null && (
          <div className="mt-6 text-center" aria-live="polite">
            <p className={`text-lg font-semibold ${GRADE_TONE[gradeSlider(done)]}`}>
              {SLIDER_GRADE_LABELS[gradeSlider(done)]}
            </p>
            <p className="text-ivory-dim" data-testid="slider-result">
              Bạn dừng ở {signed(done)} cent so với {name.toLowerCase()} thuần
              {judgementOf(done, 3) === 'in-tune'
                ? ''
                : `, tức là ${judgementText(judgementOf(done, 3))}`}
              .
              {beats !== null && Math.abs(done) > 0.5
                ? ` Còn khoảng ${beats.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} phách mỗi giây.`
                : ''}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {done === null ? (
            <button type="button" className="btn btn--primary" onClick={finish}>
              <Check aria-hidden="true" className="size-4" /> Xong
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--glass" onClick={previewInTune}>
                <Volume2 aria-hidden="true" className="size-4" /> Nghe bản đúng
              </button>
              <button type="button" className="btn btn--primary ml-auto" onClick={next}>
                Bài tiếp
              </button>
            </>
          )}
        </div>
        <p className="mt-4 text-sm text-ivory-faint">
          Phím ← → chỉnh 1 cent, ↓ ↑ chỉnh 5 cent, Enter xong hoặc sang bài tiếp, C nghe bản đúng.
        </p>
      </Glass>
      <button type="button" className="btn btn--glass mt-4" onClick={exit}>
        Kết thúc buổi
      </button>
    </>
  )
}
