import { TIMBRE_PARTIALS, type Timbre } from '../audio/timbres'
import { beatRate } from '../theory/beats'
import { INTERVALS, intervalRatio, type IntervalName } from '../theory/intervals'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { judgementText, type Judgement } from './judgement'
import { loudnessJitter } from './discrimination'
import { pick, type Rng } from './rng'
import {
  TRAINING_STAIRCASE,
  createStaircase,
  percentCorrect,
  recordAnswer,
  type StaircaseConfig,
  type StaircaseState,
} from './staircase'

/**
 * Tier 2 (FR-IN-01..03): a drone plus an overlaid note that is flat, in tune or sharp.
 * "In tune" is the just ratio over the drone (project decision: beatless means correct).
 */
export const INTON_STAIRCASE: Readonly<StaircaseConfig> = { ...TRAINING_STAIRCASE, startLevel: 30 }

/** Drone roots: the violin's open strings, kept low enough for the interval above to stay in range. */
const DRONE_ROOTS: Readonly<Record<string, readonly number[]>> = {
  P1: [55, 62, 69, 76], // G3 D4 A4 E5
  P8: [55, 62, 69], // G3 D4 A4
  P5: [55, 62, 69], // G3 D4 A4 (fifths are how the strings are tuned)
}

export function droneRootsFor(interval: IntervalName): readonly number[] {
  return DRONE_ROOTS[interval] ?? [55, 62, 69]
}

export interface IntonTrial {
  interval: IntervalName
  droneMidi: number
  droneHz: number
  /** Overlay frequency at a pure interval. */
  inTuneHz: number
  targetHz: number
  /** Offset from the pure interval: −Δ, 0 or +Δ. */
  offsetCents: number
  correctAnswer: Judgement
  /** Overlay level change in dB (FR-AU-05). */
  gainDb: number
}

export function makeIntonTrial(
  interval: IntervalName,
  levelCents: number,
  a4Hz: number,
  rng: Rng,
): IntonTrial {
  const droneMidi = pick(rng, droneRootsFor(interval))
  const droneHz = midiToHz(droneMidi, a4Hz)
  const inTuneHz = droneHz * intervalRatio(interval, 'just')
  // FR-IN-01: one third each of flat, in tune and sharp.
  const correctAnswer = pick<Judgement>(rng, ['flat', 'in-tune', 'sharp'])
  const offsetCents =
    correctAnswer === 'flat' ? -levelCents : correctAnswer === 'sharp' ? levelCents : 0
  return {
    interval,
    droneMidi,
    droneHz,
    inTuneHz,
    targetHz: hzFromCents(inTuneHz, offsetCents),
    offsetCents,
    correctAnswer,
    gainDb: loudnessJitter(rng),
  }
}

export interface IntonState {
  intervals: readonly IntervalName[]
  timbre: Timbre
  a4Hz: number
  /** One adaptive Δ per interval (FR-IN-02). */
  staircases: Partial<Record<IntervalName, StaircaseState>>
  current: IntonTrial
}

export function skillKey(interval: IntervalName): string {
  return `inton:${interval}`
}

function staircaseFor(state: Pick<IntonState, 'staircases'>, interval: IntervalName) {
  return state.staircases[interval] ?? createStaircase(INTON_STAIRCASE)
}

export function startInton(
  intervals: readonly IntervalName[],
  timbre: Timbre,
  a4Hz: number,
  rng: Rng,
  saved: Partial<Record<IntervalName, StaircaseState>> = {},
): IntonState {
  if (intervals.length === 0) throw new RangeError('Choose at least one interval')
  const staircases = { ...saved }
  const interval = pick(rng, intervals)
  return {
    intervals,
    timbre,
    a4Hz,
    staircases,
    current: makeIntonTrial(interval, staircaseFor({ staircases }, interval).level, a4Hz, rng),
  }
}

export interface IntonStep {
  state: IntonState
  trial: IntonTrial
  correct: boolean
  levelCents: number
}

export function answerInton(state: IntonState, answer: Judgement, rng: Rng): IntonStep {
  const trial = state.current
  const correct = answer === trial.correctAnswer
  const before = staircaseFor(state, trial.interval)
  const staircases = { ...state.staircases, [trial.interval]: recordAnswer(before, correct) }
  const interval = pick(rng, state.intervals)
  const nextLevel = staircaseFor({ staircases }, interval).level
  return {
    trial,
    correct,
    levelCents: before.level,
    state: { ...state, staircases, current: makeIntonTrial(interval, nextLevel, state.a4Hz, rng) },
  }
}

export function currentLevel(state: IntonState, interval: IntervalName): number {
  return staircaseFor(state, interval).level
}

export function recentIntonAccuracy(state: IntonState): number | null {
  const all = Object.values(state.staircases).flatMap((s) => s?.trials ?? [])
  if (all.length === 0) return null
  return percentCorrect({ ...createStaircase(INTON_STAIRCASE), trials: all.slice(-20) })
}

/** Beats per second of an overlay against the drone, or null if the timbre cannot beat (FR-IN-03). */
export function beatsPerSecond(trial: IntonTrial, hz: number, timbre: Timbre): number | null {
  const info = beatRate(trial.droneHz, hz, trial.interval)
  const needed = Math.max(info.lowerPartial, info.upperPartial)
  return needed <= TIMBRE_PARTIALS[timbre] ? info.rate : null
}

function formatNumber(x: number, digits = 1): string {
  return x.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

/** Feedback sentence: what was played and how many beats to listen for (FR-IN-03). */
export function describeInton(trial: IntonTrial, timbre: Timbre): string {
  const name = INTERVALS[trial.interval].label.toLowerCase()
  if (trial.offsetCents === 0) {
    return `Nốt đè đúng ${name} thuần: không có tiếng phách.`
  }
  const size = Math.abs(trial.offsetCents)
  const amount = size < 10 ? formatNumber(size) : Math.round(size).toString()
  const direction = judgementText(trial.offsetCents < 0 ? 'flat' : 'sharp')
  const beats = beatsPerSecond(trial, trial.targetHz, timbre)
  const beatText =
    beats === null
      ? ' Âm sắc này không tạo phách ở quãng này, hãy nghe độ "cộng hưởng".'
      : ` Nghe tiếng phách khoảng ${formatNumber(beats)} lần/giây.`
  return `Nốt đè ${direction} ${amount} cent so với ${name} thuần.${beatText}`
}
