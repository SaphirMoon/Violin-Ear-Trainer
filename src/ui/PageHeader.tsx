import type { ReactNode } from 'react'
import type { Tier } from '../training/sessionPlan'
import { TierBadge } from './TierBadge'

export function PageHeader({
  heading,
  summary,
  tier,
  children,
}: {
  heading: string
  summary?: string
  tier?: Tier
  children?: ReactNode
}) {
  return (
    <header className="mb-8 max-w-[62ch]">
      {tier && (
        <p className="mb-3 flex items-center gap-2 text-sm font-medium text-ivory-dim">
          <TierBadge tier={tier} />
          Tầng {tier}
        </p>
      )}
      <h1
        id="page-title"
        className="font-display text-[2.25rem] leading-[1.05] font-semibold tracking-[-0.025em] text-balance sm:text-[3rem]"
      >
        {heading}
      </h1>
      {summary && <p className="mt-3 text-[1.05rem] leading-relaxed text-ivory-dim">{summary}</p>}
      {children}
    </header>
  )
}
