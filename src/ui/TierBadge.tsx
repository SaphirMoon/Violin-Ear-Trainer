import type { Tier } from '../training/sessionPlan'

const TIER_BG: Record<Tier, string> = {
  1: 'bg-tier-1',
  2: 'bg-tier-2',
  3: 'bg-tier-3',
  4: 'bg-tier-4',
}

/** Small numeral disc in the tier's identity colour. Decorative: callers provide the text label. */
export function TierBadge({ tier, size = 'sm' }: { tier: Tier; size?: 'sm' | 'lg' }) {
  const dims = size === 'lg' ? 'size-10 text-lg' : 'size-6 text-xs'
  return (
    <span
      aria-hidden="true"
      className={`${TIER_BG[tier]} ${dims} inline-grid shrink-0 place-items-center rounded-full font-display font-semibold text-ebony shadow-[inset_0_1px_0_rgb(255_255_255/0.5)]`}
    >
      {tier}
    </span>
  )
}
