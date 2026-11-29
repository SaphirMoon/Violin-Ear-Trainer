import type { Timbre } from '../audio/timbres'
import { REGISTERS, type RegisterId } from '../theory/ranges'
import { makePairTrial, type PairTrial, type PitchDirection } from './discrimination'
import type { Rng } from './rng'
import {
  ASSESSMENT_STAIRCASE,
  createStaircase,
  isFinished,
  recordAnswer,
  threshold,
  type StaircaseState,
} from './staircase'

/** Threshold assessment (FR-AS-01..03): one timbre, one register, a 2-down/1-up staircase. */
export interface AssessmentState {
  timbre: Timbre
  register: RegisterId
  a4Hz: number
  staircase: StaircaseState
  current: PairTrial
}

export function startAssessment(
  timbre: Timbre,
  register: RegisterId,
  a4Hz: number,
  rng: Rng,
): AssessmentState {
  const staircase = createStaircase(ASSESSMENT_STAIRCASE)
  return {
    timbre,
    register,
    a4Hz,
    staircase,
    current: makePairTrial(REGISTERS[register], staircase.level, a4Hz, rng),
  }
}

export interface AssessmentStep {
  state: AssessmentState
  correct: boolean
  /** The trial that was just answered. */
  trial: PairTrial
  levelCents: number
  done: boolean
}

export function answerAssessment(
  state: AssessmentState,
  response: PitchDirection,
  rng: Rng,
): AssessmentStep {
  const trial = state.current
  const correct = response === trial.answer
  const levelCents = state.staircase.level
  const staircase = recordAnswer(state.staircase, correct)
  const done = isFinished(staircase)
  const next = done
    ? trial
    : makePairTrial(REGISTERS[state.register], staircase.level, state.a4Hz, rng)
  return { state: { ...state, staircase, current: next }, correct, trial, levelCents, done }
}

export interface AssessmentResult {
  thresholdCents: number
  reversals: number[]
  trialCount: number
}

export function assessmentResult(state: AssessmentState): AssessmentResult {
  return {
    thresholdCents: threshold(state.staircase) ?? state.staircase.level,
    reversals: [...state.staircase.reversalLevels],
    trialCount: state.staircase.trials.length,
  }
}

/** Progress for the UI, 0–1: the larger of reversals and trials towards their stop rule. */
export function assessmentProgress(state: AssessmentState): number {
  const { maxReversals = 1, maxTrials = 1 } = state.staircase.config
  return Math.min(
    1,
    Math.max(
      state.staircase.reversalLevels.length / maxReversals,
      state.staircase.trials.length / maxTrials,
    ),
  )
}

/** Reference bands from the requirements (section 1), for the result screen. */
export const THRESHOLD_BANDS = [
  { max: 5, label: 'Mức nhạc công chuyên nghiệp' },
  { max: 15, label: 'Mức người học nhạc có luyện' },
  { max: 50, label: 'Mức người chưa luyện tai' },
  { max: Infinity, label: 'Cần luyện thêm phân biệt cao độ' },
] as const

export function thresholdBand(cents: number): string {
  return THRESHOLD_BANDS.find((b) => cents <= b.max)!.label
}
