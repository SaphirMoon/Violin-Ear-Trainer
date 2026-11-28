import type { RouteInfo } from './routes'

/** Temporary page body until each module's milestone lands. */
export function PlaceholderPage({ info }: { info: RouteInfo }) {
  return (
    <section aria-labelledby="page-title" className="max-w-prose">
      <h1 id="page-title" className="text-2xl font-semibold tracking-tight">
        {info.title}
      </h1>
      <p className="mt-2 text-stone-600 dark:text-stone-400">{info.summary}</p>
      <p className="mt-6 inline-block rounded-md border border-dashed border-stone-300 px-3 py-2 text-sm text-stone-500 dark:border-stone-700">
        Chưa làm · dự kiến ở {info.milestone}
      </p>
    </section>
  )
}
