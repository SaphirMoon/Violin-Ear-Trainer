import { JUDGEMENT_LABELS, type Judgement } from './judgement'

/**
 * FR-PR-03: systematic answer tendencies, e.g. calling an in-tune note "sharp" too often.
 * Only reported with enough answers and a clear tendency, so noise is not shown as advice.
 */
export const MIN_ANSWERS = 20
export const BIAS_THRESHOLD = 0.15

export interface JudgementAnswer {
  correct: Judgement
  answer: Judgement
}

export interface BiasFinding {
  id: string
  /** Plain-language description for the progress page. */
  message: string
  /** Strength of the tendency, 0–1. */
  strength: number
  n: number
}

const pct = (x: number) => `${Math.round(x * 100)}%`

/**
 * Two checks on flat / in tune / sharp answers:
 * 1. In-tune notes mislabelled more often one way than the other.
 * 2. Overall lean: "sharp" answered more (or less) often than sharp notes were played.
 */
export function judgementBias(answers: readonly JudgementAnswer[], context: string): BiasFinding[] {
  const findings: BiasFinding[] = []
  const inTune = answers.filter((a) => a.correct === 'in-tune')
  if (inTune.length >= MIN_ANSWERS / 2) {
    const asSharp = inTune.filter((a) => a.answer === 'sharp').length / inTune.length
    const asFlat = inTune.filter((a) => a.answer === 'flat').length / inTune.length
    const diff = asSharp - asFlat
    if (Math.abs(diff) >= BIAS_THRESHOLD) {
      const side: Judgement = diff > 0 ? 'sharp' : 'flat'
      findings.push({
        id: `${context}:in-tune-as-${side}`,
        message: `${context}: khi nốt thật ra đúng, bạn chọn "${JUDGEMENT_LABELS[side]}" ${pct(diff > 0 ? asSharp : asFlat)} số lần (chọn "${JUDGEMENT_LABELS[side === 'sharp' ? 'flat' : 'sharp']}" ${pct(diff > 0 ? asFlat : asSharp)}).`,
        strength: Math.abs(diff),
        n: inTune.length,
      })
    }
  }
  if (answers.length >= MIN_ANSWERS) {
    const said = (j: Judgement) => answers.filter((a) => a.answer === j).length / answers.length
    const played = (j: Judgement) => answers.filter((a) => a.correct === j).length / answers.length
    const lean = said('sharp') - played('sharp') - (said('flat') - played('flat'))
    if (Math.abs(lean) >= BIAS_THRESHOLD * 2) {
      const side: Judgement = lean > 0 ? 'sharp' : 'flat'
      findings.push({
        id: `${context}:lean-${side}`,
        message: `${context}: nhìn chung bạn chọn "${JUDGEMENT_LABELS[side]}" nhiều hơn số lần nốt thật sự ${side === 'sharp' ? 'già' : 'non'}.`,
        strength: Math.abs(lean) / 2,
        n: answers.length,
      })
    }
  }
  return findings
}

export interface DirectionAnswer {
  correct: 'higher' | 'lower'
  answer: 'higher' | 'lower'
}

/** Tier 1 / assessment: answering "higher" (or "lower") more than half the time when unsure. */
export function directionBias(answers: readonly DirectionAnswer[], context: string): BiasFinding[] {
  if (answers.length < MIN_ANSWERS) return []
  const higher = answers.filter((a) => a.answer === 'higher').length / answers.length
  const playedHigher = answers.filter((a) => a.correct === 'higher').length / answers.length
  const lean = higher - playedHigher
  if (Math.abs(lean) < BIAS_THRESHOLD) return []
  return [
    {
      id: `${context}:lean-${lean > 0 ? 'higher' : 'lower'}`,
      message: `${context}: bạn chọn "${lean > 0 ? 'Cao hơn' : 'Thấp hơn'}" ${pct(lean > 0 ? higher : 1 - higher)} số lần, trong khi chỉ khoảng ${pct(lean > 0 ? playedHigher : 1 - playedHigher)} thật sự như vậy.`,
      strength: Math.abs(lean),
      n: answers.length,
    },
  ]
}

/** Same/different catch trials: identical tones called "different" (false alarms). */
export function falseAlarmBias(
  catchAnswers: readonly { answer: 'same' | 'different' }[],
  context: string,
): BiasFinding[] {
  if (catchAnswers.length < MIN_ANSWERS / 2) return []
  const rate = catchAnswers.filter((a) => a.answer === 'different').length / catchAnswers.length
  if (rate < 0.3) return []
  return [
    {
      id: `${context}:false-alarm`,
      message: `${context}: khi hai âm giống hệt nhau, bạn vẫn chọn "Khác" ${pct(rate)} số lần.`,
      strength: rate,
      n: catchAnswers.length,
    },
  ]
}
