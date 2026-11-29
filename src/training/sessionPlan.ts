/** Training tiers (FR-SE-01): 1 discrimination, 2 intonation vs drone, 3 identification, 4 play & judge. */
export type Tier = 1 | 2 | 3 | 4

export interface SessionBlock {
  tier: Tier
  minutes: number
}

/** Default "today's session" (FR-SE-01): 2' tier 1 warm-up, 4' tier 2, 3' tier 3, 4' tier 4. */
export const DEFAULT_SESSION_BLOCKS: readonly SessionBlock[] = [
  { tier: 1, minutes: 2 },
  { tier: 2, minutes: 4 },
  { tier: 3, minutes: 3 },
  { tier: 4, minutes: 4 },
]

export function totalMinutes(blocks: readonly SessionBlock[]): number {
  return blocks.reduce((sum, b) => sum + b.minutes, 0)
}
