import { Hammer } from 'lucide-react'
import { Glass } from '../ui/Glass'
import { PageHeader } from '../ui/PageHeader'
import type { RouteInfo } from './routes'

/** Temporary page body until each module's milestone lands. */
export function PlaceholderPage({ info }: { info: RouteInfo }) {
  return (
    <section aria-labelledby="page-title">
      <PageHeader heading={info.heading} summary={info.summary} tier={info.tier} />
      <Glass variant="card" className="flex max-w-[34rem] items-start gap-4 p-5">
        <Hammer
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-amber"
          strokeWidth={1.75}
        />
        <div>
          <p className="font-semibold">Màn này chưa làm xong</p>
          <p className="mt-1 text-sm text-ivory-dim">Dự kiến có ở mốc {info.milestone}.</p>
        </div>
      </Glass>
    </section>
  )
}
