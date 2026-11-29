/**
 * Transformed up-down staircase (Levitt 1971) with multiplicative steps.
 *
 * n-down/1-up converges on the level answered correctly with probability 0.5^(1/n):
 * 2-down/1-up → 70.7 % (assessment, FR-AS-01), 3-down/1-up → 79.4 % (training, FR-DI-04).
 * The state is a plain JSON object so it can be persisted and restored between sessions.
 */
export interface StaircaseConfig {
  /** First level presented, in cents. */
  startLevel: number
  /** Consecutive correct answers needed to make the task harder. */
  nDown: number
  /** Step factor used before `stepChangeAfterReversals` reversals. */
  initialStepFactor: number
  /** Step factor used afterwards. */
  finalStepFactor: number
  stepChangeAfterReversals: number
  minLevel: number
  maxLevel: number
  /** Stop after this many reversals. Undefined: never stop (training mode). */
  maxReversals?: number
  /** Stop after this many trials. Undefined: never stop. */
  maxTrials?: number
  /** Number of final reversals averaged (geometric mean) for the threshold. */
  thresholdReversals: number
}

/** FR-AS-01/02: 2-down/1-up from 50 cents, ×1.5 then ×1.2, stop at 12 reversals or 80 trials. */
export const ASSESSMENT_STAIRCASE: Readonly<StaircaseConfig> = {
  startLevel: 50,
  nDown: 2,
  initialStepFactor: 1.5,
  finalStepFactor: 1.2,
  stepChangeAfterReversals: 4,
  minLevel: 0.5,
  maxLevel: 100,
  maxReversals: 12,
  maxTrials: 80,
  thresholdReversals: 8,
}

/** FR-DI-04: continuous 3-down/1-up practice that keeps accuracy near 79 %. */
export const TRAINING_STAIRCASE: Readonly<StaircaseConfig> = {
  startLevel: 50,
  nDown: 3,
  initialStepFactor: 1.5,
  finalStepFactor: 1.2,
  stepChangeAfterReversals: 4,
  minLevel: 0.5,
  maxLevel: 100,
  thresholdReversals: 8,
}

export type Direction = 'down' | 'up'

export interface StaircaseTrial {
  level: number
  correct: boolean
  /** This answer changed the direction of travel. */
  reversal: boolean
}

export interface StaircaseState {
  config: StaircaseConfig
  /** Level to present on the next trial. */
  level: number
  trials: StaircaseTrial[]
  /** Levels at which each reversal happened, in order. */
  reversalLevels: number[]
  /** Correct answers in a row since the last step. */
  correctRun: number
  /** Direction of the last step, null before the first step. */
  lastDirection: Direction | null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function validate(config: StaircaseConfig): void {
  if (!(config.minLevel > 0) || config.minLevel > config.maxLevel) {
    throw new RangeError('Staircase needs 0 < minLevel <= maxLevel')
  }
  if (!(config.initialStepFactor > 1) || !(config.finalStepFactor > 1)) {
    throw new RangeError('Step factors must be greater than 1')
  }
  if (!Number.isInteger(config.nDown) || config.nDown < 1) {
    throw new RangeError('nDown must be a positive integer')
  }
}

export function createStaircase(
  config: StaircaseConfig,
  startLevel: number = config.startLevel,
): StaircaseState {
  validate(config)
  return {
    config: { ...config },
    level: clamp(startLevel, config.minLevel, config.maxLevel),
    trials: [],
    reversalLevels: [],
    correctRun: 0,
    lastDirection: null,
  }
}

/** Records the answer to the trial presented at `state.level` and returns the next state. */
export function recordAnswer(state: StaircaseState, correct: boolean): StaircaseState {
  const { config } = state
  const presented = state.level
  let correctRun = correct ? state.correctRun + 1 : 0
  let step: Direction | null = null
  if (correct && correctRun >= config.nDown) {
    step = 'down'
    correctRun = 0
  } else if (!correct) {
    step = 'up'
  }

  const reversal = step !== null && state.lastDirection !== null && step !== state.lastDirection
  const reversalLevels = reversal ? [...state.reversalLevels, presented] : state.reversalLevels

  let level = presented
  if (step) {
    const factor =
      reversalLevels.length < config.stepChangeAfterReversals
        ? config.initialStepFactor
        : config.finalStepFactor
    level = clamp(
      step === 'down' ? presented / factor : presented * factor,
      config.minLevel,
      config.maxLevel,
    )
  }

  return {
    config,
    level,
    trials: [...state.trials, { level: presented, correct, reversal }],
    reversalLevels,
    correctRun,
    lastDirection: step ?? state.lastDirection,
  }
}

export function isFinished(state: StaircaseState): boolean {
  const { maxReversals, maxTrials } = state.config
  return (
    (maxReversals !== undefined && state.reversalLevels.length >= maxReversals) ||
    (maxTrials !== undefined && state.trials.length >= maxTrials)
  )
}

function geometricMean(values: readonly number[]): number {
  return Math.exp(values.reduce((sum, v) => sum + Math.log(v), 0) / values.length)
}

/**
 * Threshold estimate (FR-AS-02): geometric mean of the last `thresholdReversals` reversal levels.
 * With fewer reversals it uses all of them; with none, the current level. Null before any trial.
 */
export function threshold(state: StaircaseState): number | null {
  if (state.trials.length === 0) return null
  const last = state.reversalLevels.slice(-state.config.thresholdReversals)
  return last.length > 0 ? geometricMean(last) : state.level
}

/** Share of correct answers, optionally over the last `window` trials only. */
export function percentCorrect(state: StaircaseState, window?: number): number | null {
  const trials = window ? state.trials.slice(-window) : state.trials
  if (trials.length === 0) return null
  return trials.filter((t) => t.correct).length / trials.length
}
