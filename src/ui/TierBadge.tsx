import { Badge } from '@/components/ui/badge'
import type { Tier } from '../training/sessionPlan'

/** Tier numeral as an outline badge. Decorative: callers provide the text label. */
export function TierBadge({ tier }: { tier: Tier; size?: 'sm' | 'lg' }) {
  return (
    <Badge variant="outline" aria-hidden="true" className="tabular-nums">
      {tier}
    </Badge>
  )
}
