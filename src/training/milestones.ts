/** Progression rules: when to re-measure (FR-AS-04) and when tier 1 unlocks the violin timbre (FR-DI-05). */
const DAY_MS = 86_400_000

export const REASSESS_AFTER_DAYS = 7

export interface ReassessStatus {
  due: boolean
  /** Whole days since the latest assessment. */
  daysSince?: number
  latestAt?: number
}

/** Due once the latest assessment is at least a week old. No assessment yet: not "due" (first one is offered instead). */
export function reassessment(
  assessments: readonly { createdAt: number }[],
  now = Date.now(),
): ReassessStatus {
  if (assessments.length === 0) return { due: false }
  const latestAt = Math.max(...assessments.map((a) => a.createdAt))
  const daysSince = Math.floor((now - latestAt) / DAY_MS)
  return { due: daysSince >= REASSESS_AFTER_DAYS, daysSince, latestAt }
}

export const VIOLIN_UNLOCK_CENTS = 25

export interface UnlockStatus {
  unlocked: boolean
  /** Best sine threshold so far (assessment or current tier 1 level), if any. */
  bestSineCents?: number
}

/**
 * FR-DI-05: tier 1 offers the violin timbre once the sine threshold is below 25 cents.
 * Evidence is the best sine assessment or the current sine practice level; a timbre the
 * player already practised with is never taken away.
 */
export function violinUnlock(
  sineAssessmentCents: readonly number[],
  sinePracticeLevel?: number,
  alreadyPractisedViolin = false,
): UnlockStatus {
  const evidence = [
    ...sineAssessmentCents,
    ...(sinePracticeLevel !== undefined ? [sinePracticeLevel] : []),
  ]
  const bestSineCents = evidence.length ? Math.min(...evidence) : undefined
  return {
    unlocked:
      alreadyPractisedViolin ||
      (bestSineCents !== undefined && bestSineCents < VIOLIN_UNLOCK_CENTS),
    bestSineCents,
  }
}
