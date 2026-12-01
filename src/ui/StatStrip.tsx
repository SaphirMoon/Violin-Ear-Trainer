export interface Stat {
  label: string
  value: string
}

/** Session numbers shown above an exercise: big narrow figures, small labels, no box. */
export function StatStrip({ stats }: { stats: readonly Stat[] }) {
  return (
    <dl className="mb-8 flex flex-wrap gap-x-10 gap-y-4">
      {stats.map((s) => (
        <div key={s.label} className="flex flex-col-reverse">
          <dt className="text-xs text-fg-dim">{s.label}</dt>
          <dd className="display-number m-0 text-[2rem] leading-tight font-semibold">{s.value}</dd>
        </div>
      ))}
    </dl>
  )
}
