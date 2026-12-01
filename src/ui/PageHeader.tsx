import type { ReactNode } from 'react'

export function PageHeader({
  heading,
  summary,
  children,
}: {
  heading: string
  summary?: string
  children?: ReactNode
}) {
  return (
    <header className="mb-10 max-w-[62ch]">
      <h1
        id="page-title"
        className="font-display text-[2.25rem] leading-[1.05] font-bold tracking-[-0.02em] text-balance sm:text-[2.875rem]"
      >
        {heading}
      </h1>
      {summary && <p className="mt-3 leading-relaxed text-fg-dim">{summary}</p>}
      {children}
    </header>
  )
}
