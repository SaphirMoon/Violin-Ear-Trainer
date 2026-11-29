import { Glass } from './Glass'

export interface Stat {
  label: string
  value: string
}

/** Compact row of session numbers shown above an exercise. */
export function StatStrip({ stats }: { stats: readonly Stat[] }) {
  return (
    <Glass variant="card" className="mb-4 grid grid-cols-3 divide-x divide-white/10 py-3">
      {stats.map((s) => (
        <div key={s.label} className="px-4 text-center">
          <p className="display-number text-2xl font-semibold">{s.value}</p>
          <p className="text-xs text-ivory-dim">{s.label}</p>
        </div>
      ))}
    </Glass>
  )
}
