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
import type { VetDatabase } from './db'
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
