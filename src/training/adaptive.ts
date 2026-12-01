import { DEFAULT_SESSION_BLOCKS, totalMinutes, type SessionBlock, type Tier } from './sessionPlan'

/**
 * FR-SE-01 (P1): today's session leans towards the weakest tier. Each tier gets a weakness
 * score in [0, 1] measured against the 12-week goals in the requirements; the fixed minimum
 * per tier keeps every skill in the session.
 */
export interface TierEvidence {
  /** Current tier 1 staircase level, cents (goal < 15). */
  tier1LevelCents?: number
  /** Current tier 2 delta, cents (goal: 80 % correct at 15 cents). */
  tier2LevelCents?: number
  /** Recent tier 3 accuracy, 0–1 (goal ≥ 0.9 is comfortable). */
  tier3Accuracy?: number
  /** Recent self-judgement calibration, 0–1 (goal ≥ 0.7). */
  tier4Calibration?: number
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
const UNKNOWN = 0.5

export function tierWeakness(e: TierEvidence): Record<Tier, number> {
  return {
    1: e.tier1LevelCents === undefined ? UNKNOWN : clamp01((e.tier1LevelCents - 10) / 30),
    2: e.tier2LevelCents === undefined ? UNKNOWN : clamp01((e.tier2LevelCents - 10) / 30),
    3: e.tier3Accuracy === undefined ? UNKNOWN : clamp01((0.95 - e.tier3Accuracy) / 0.5),
    4: e.tier4Calibration === undefined ? UNKNOWN : clamp01((0.85 - e.tier4Calibration) / 0.5),
  }
}

export const MIN_BLOCK_MINUTES = 2

/**
 * Splits the session's total minutes: every tier keeps `MIN_BLOCK_MINUTES`, the rest goes to
 * tiers in proportion to weakness (largest remainders first so the total stays exact). Order
 * stays 1 → 4 so tier 1 remains the warm-up.
 */
export function adaptivePlan(
  weakness: Readonly<Record<Tier, number>>,
  base: readonly SessionBlock[] = DEFAULT_SESSION_BLOCKS,
): SessionBlock[] {
  const total = totalMinutes(base)
  const spare = total - MIN_BLOCK_MINUTES * base.length
  const weights = base.map((b) => weakness[b.tier])
  const sum = weights.reduce((a, w) => a + w, 0)
  if (sum === 0 || spare <= 0) return base.map((b) => ({ ...b }))
  const exact = weights.map((w) => (w / sum) * spare)
  const extra = exact.map(Math.floor)
  let left = spare - extra.reduce((a, x) => a + x, 0)
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0])
  for (const [, i] of order) {
    if (left-- <= 0) break
    extra[i]!++
  }
  return base.map((b, i) => ({ tier: b.tier, minutes: MIN_BLOCK_MINUTES + extra[i]! }))
}

/** The tier with the highest weakness, for the explanation on the home page. */
export function weakestTier(weakness: Readonly<Record<Tier, number>>): Tier {
  return ([1, 2, 3, 4] as Tier[]).reduce((best, t) => (weakness[t] > weakness[best] ? t : best), 1)
}

export interface TodayPlan {
  blocks: SessionBlock[]
  /** Tier the session leans towards, or null when there is no evidence yet. */
  focus: Tier | null
}

/** Default blocks until some practice is recorded; afterwards lean towards the weakest tier. */
export function todayPlan(e: TierEvidence, base = DEFAULT_SESSION_BLOCKS): TodayPlan {
  const known = Object.values(e).some((v) => v !== undefined)
  if (!known) return { blocks: base.map((b) => ({ ...b })), focus: null }
  const weakness = tierWeakness(e)
  if (Object.values(weakness).every((w) => w === 0)) {
    return { blocks: base.map((b) => ({ ...b })), focus: null }
  }
  return { blocks: adaptivePlan(weakness, base), focus: weakestTier(weakness) }
}
