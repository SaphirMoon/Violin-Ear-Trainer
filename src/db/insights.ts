import { DRONE_INTERVALS_MVP } from '../theory/intervals'
import type { TierEvidence } from '../training/adaptive'
import {
  directionBias,
  falseAlarmBias,
  judgementBias,
  type BiasFinding,
  type DirectionAnswer,
} from '../training/bias'
import type { Judgement } from '../training/judgement'
import { calibration } from '../training/playJudge'
import type { Tier } from '../training/sessionPlan'
import { levelTrend, rateTrend, splitWeeks, type TierTrend } from '../training/trend'
import type { VetDatabase } from './db'
import type { AssessmentRecord, TrialRecord } from './schema'
import { recentTrials } from './repo'

const JUDGEMENTS = new Set(['flat', 'in-tune', 'sharp'])
const isJudgement = (x: string): x is Judgement => JUDGEMENTS.has(x)

/** Evidence for the weakest-tier session plan (FR-SE-01 P1), from what is stored locally. */
export async function loadTierEvidence(db: VetDatabase): Promise<TierEvidence> {
  const skills = await db.skillState.toArray()
  const latestDiscrim = skills
    .filter((s) => s.key.startsWith('discrim:'))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  const inton = skills.filter((s) =>
    (DRONE_INTERVALS_MVP as readonly string[]).includes(s.key.replace('inton:', '')),
  )
  const ident = await recentTrials(db, 'ident', 50)
  const takes = await db.playTakes.orderBy('createdAt').reverse().limit(30).toArray()
  return {
    tier1LevelCents: latestDiscrim?.currentDeltaCents,
    tier2LevelCents: inton.length
      ? inton.reduce((s, x) => s + x.currentDeltaCents, 0) / inton.length
      : undefined,
    tier3Accuracy: ident.length
      ? ident.filter((t) => t.isCorrect).length / ident.length
      : undefined,
    tier4Calibration: calibration(takes) ?? undefined,
  }
}

export type WeeklyTrends = Partial<Record<Tier, TierTrend>>

/** Last 7 days against the 7 before, one measure per tier (see training/trend.ts). */
export async function loadWeeklyTrends(db: VetDatabase, now = Date.now()): Promise<WeeklyTrends> {
  const since = now - 14 * 86_400_000
  const [trials, takes] = await Promise.all([
    db.trials.where('createdAt').above(since).toArray(),
    db.playTakes.where('createdAt').above(since).toArray(),
  ])
  const [tw, lw] = splitWeeks(trials, now)
  const levels = (xs: TrialRecord[], keep: (t: TrialRecord) => boolean) =>
    xs.filter(keep).map((t) => t.staircaseLevel)
  const hits = (xs: TrialRecord[], keep: (t: TrialRecord) => boolean) =>
    xs.filter(keep).map((t) => t.isCorrect)
  const discrim = (t: TrialRecord) => t.module === 'discrim'
  const inton = (t: TrialRecord) => t.module === 'inton' && t.exerciseType.startsWith('drone-')
  const ident = (t: TrialRecord) =>
    t.module === 'ident' && !t.exerciseType.startsWith('degree-tune')
  const [pw, pl] = splitWeeks(takes, now)
  const out: WeeklyTrends = {
    1: levelTrend(levels(tw, discrim), levels(lw, discrim)),
    2: levelTrend(levels(tw, inton), levels(lw, inton)),
    3: rateTrend(hits(tw, ident), hits(lw, ident)),
    4: rateTrend(
      pw.map((t) => t.matched),
      pl.map((t) => t.matched),
    ),
  }
  return out
}

/** The measurement before `latest` with the same sound and register. */
export async function previousAssessment(
  db: VetDatabase,
  latest: AssessmentRecord,
): Promise<AssessmentRecord | undefined> {
  const same = await db.assessments
    .where('[timbre+register]')
    .equals([latest.timbre, latest.register])
    .toArray()
  return same
    .filter((a) => a.createdAt < latest.createdAt)
    .sort((a, b) => b.createdAt - a.createdAt)[0]
}

/** FR-PR-03: answer tendencies across tiers, strongest first. */
export async function loadBiasFindings(db: VetDatabase): Promise<BiasFinding[]> {
  const [inton, discrim, assess, ident] = await Promise.all([
    recentTrials(db, 'inton', 200),
    recentTrials(db, 'discrim', 200),
    recentTrials(db, 'assess', 200),
    recentTrials(db, 'ident', 200),
  ])
  const takes = await db.playTakes.orderBy('createdAt').reverse().limit(100).toArray()

  const intonAnswers = inton
    .filter((t) => t.exerciseType.startsWith('drone-'))
    .filter((t) => isJudgement(t.correctAnswer) && isJudgement(t.userAnswer))
    .map((t) => ({ correct: t.correctAnswer as Judgement, answer: t.userAnswer as Judgement }))

  const playAnswers = takes.map((t) => ({ correct: t.actualJudgement, answer: t.selfJudgement }))

  const identTune = ident
    .filter((t) => t.exerciseType.startsWith('degree-tune'))
    .map((t) => ({
      correct: t.correctAnswer.split('|')[1] ?? '',
      answer: t.userAnswer.split('|')[1] ?? '',
    }))
    .filter((a) => isJudgement(a.correct) && isJudgement(a.answer))
    .map((a) => ({ correct: a.correct as Judgement, answer: a.answer as Judgement }))

  const direction: DirectionAnswer[] = [...discrim, ...assess]
    .filter((t) => t.exerciseType === 'higher-lower' || t.exerciseType === 'glide')
    .filter(
      (t) =>
        ['higher', 'lower'].includes(t.correctAnswer) && ['higher', 'lower'].includes(t.userAnswer),
    )
    .map((t) => ({
      correct: t.correctAnswer as 'higher' | 'lower',
      answer: t.userAnswer as 'higher' | 'lower',
    }))

  const catches = discrim
    .filter((t) => t.exerciseType === 'same-different' && t.correctAnswer === 'same')
    .map((t) => ({ answer: t.userAnswer as 'same' | 'different' }))

  return [
    ...judgementBias(intonAnswers, 'Nghe phô'),
    ...judgementBias(playAnswers, 'Tự nghe'),
    ...judgementBias(identTune, 'Nhận diện, bậc + phô'),
    ...directionBias(direction, 'Phân biệt và đo ngưỡng'),
    ...falseAlarmBias(catches, 'Giống hay khác'),
  ].sort((a, b) => b.strength - a.strength)
}
