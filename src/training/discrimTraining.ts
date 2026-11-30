import type { Timbre } from '../audio/timbres'
import { glideTone, type ToneSpec } from '../audio/synth'
import { hzFromCents } from '../theory/pitch'
import type { MidiRange } from '../theory/ranges'
import { makePairTrial, type PairTrial, type PitchDirection } from './discrimination'
import { chance, type Rng } from './rng'
import {
  TRAINING_STAIRCASE,
  createStaircase,
  percentCorrect,
  recordAnswer,
  type StaircaseState,
} from './staircase'

/** Tier 1 modes (FR-DI-01, FR-DI-02). */
export type DiscrimMode = 'higher-lower' | 'same-different' | 'glide'
export type SameDifferent = 'same' | 'different'
export type DiscrimAnswer = PitchDirection | SameDifferent

/** First-position violin range used for tier 1: G3 to B5. */
export const TIER1_RANGE: Readonly<MidiRange> = { low: 55, high: 83 }

/** Share of same/different trials where both tones are identical (FR-DI-02). */
export const CATCH_RATE = 0.2

export interface DiscrimTrial extends PairTrial {
  mode: DiscrimMode
  /** Same/different only: identical tones. */
  catch: boolean
  correctAnswer: DiscrimAnswer
}

export interface DiscrimState {
  mode: DiscrimMode
  timbre: Timbre
  a4Hz: number
  staircase: StaircaseState
  current: DiscrimTrial
  /** Same/different catch trials answered "different". */
  falseAlarms: number
  catchTrials: number
}

export function skillKey(mode: DiscrimMode, timbre: Timbre): string {
  return `discrim:${mode}:${timbre}`
}

export function makeDiscrimTrial(
  mode: DiscrimMode,
  levelCents: number,
  a4Hz: number,
  rng: Rng,
): DiscrimTrial {
  const pair = makePairTrial(TIER1_RANGE, levelCents, a4Hz, rng)
  // Glide (FR-DI-06): the reference is where the tone starts, the target where it ends.
  if (mode === 'higher-lower' || mode === 'glide') {
    return { ...pair, mode, catch: false, correctAnswer: pair.answer }
  }
  if (chance(rng, CATCH_RATE)) {
    return {
      ...pair,
      targetHz: pair.referenceHz,
      deviationCents: 0,
      mode,
      catch: true,
      correctAnswer: 'same',
    }
  }
  return { ...pair, mode, catch: false, correctAnswer: 'different' }
}

/** Starts or resumes practice; a stored staircase continues where the last session stopped (FR-DI-04). */
export function startDiscrim(
  mode: DiscrimMode,
  timbre: Timbre,
  a4Hz: number,
  rng: Rng,
  saved?: StaircaseState,
): DiscrimState {
  const staircase = saved ?? createStaircase(TRAINING_STAIRCASE)
  return {
    mode,
    timbre,
    a4Hz,
    staircase,
    current: makeDiscrimTrial(mode, staircase.level, a4Hz, rng),
    falseAlarms: 0,
    catchTrials: 0,
  }
}

export interface DiscrimStep {
  state: DiscrimState
  trial: DiscrimTrial
  correct: boolean
  /** Staircase level when the trial was presented. */
  levelCents: number
}

/**
 * Scores an answer. Catch trials do not move the staircase (they measure bias), every
 * other trial does. The next trial is drawn at the updated level.
 */
export function answerDiscrim(state: DiscrimState, answer: DiscrimAnswer, rng: Rng): DiscrimStep {
  const trial = state.current
  const correct = answer === trial.correctAnswer
  const levelCents = state.staircase.level
  const staircase = trial.catch ? state.staircase : recordAnswer(state.staircase, correct)
  return {
    trial,
    correct,
    levelCents,
    state: {
      ...state,
      staircase,
      current: makeDiscrimTrial(state.mode, staircase.level, state.a4Hz, rng),
      catchTrials: state.catchTrials + (trial.catch ? 1 : 0),
      falseAlarms: state.falseAlarms + (trial.catch && !correct ? 1 : 0),
    },
  }
}

/** Accuracy over the last 20 staircase trials, for the session strip. */
export function recentAccuracy(state: DiscrimState): number | null {
  return percentCorrect(state.staircase, 20)
}

/** Feedback sentence describing what was actually played (FR-DI-03). */
export function describeTrial(trial: DiscrimTrial): string {
  if (trial.catch) return 'Hai âm giống hệt nhau.'
  if (trial.mode === 'glide') {
    const size = Math.abs(trial.deviationCents)
    const amount =
      size < 10
        ? size.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        : Math.round(size).toString()
    return `Âm trượt ${trial.deviationCents > 0 ? 'lên' : 'xuống'} ${amount} cent.`
  }
  const size = Math.abs(trial.deviationCents)
  const amount =
    size < 10
      ? size.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      : Math.round(size).toString()
  return `Âm thứ hai ${trial.deviationCents > 0 ? 'cao' : 'thấp'} hơn ${amount} cent.`
}

/**
 * "Exaggerated comparison" (FR-DI-03): the same reference with the deviation ×3, then ×1,
 * so the ear can lock onto the direction before hearing the real size again.
 */
export function exaggeratedTones(trial: DiscrimTrial, timbre: Timbre, factor = 3): ToneSpec[] {
  if (trial.mode === 'glide') {
    const big = glideTone(trial.referenceHz, trial.deviationCents * factor, timbre)
    const real = glideTone(trial.referenceHz, trial.deviationCents, timbre)
    return [big, { ...real, offset: big.duration + 0.6 }]
  }
  const big = hzFromCents(trial.referenceHz, trial.deviationCents * factor)
  const t = 0.6
  const gap = 0.4
  const pairLen = t * 2 + gap
  const between = 0.8
  return [
    { hz: trial.referenceHz, duration: t, timbre, offset: 0 },
    { hz: big, duration: t, timbre, offset: t + gap },
    { hz: trial.referenceHz, duration: t, timbre, offset: pairLen + between },
    { hz: trial.targetHz, duration: t, timbre, offset: pairLen + between + t + gap },
  ]
}
