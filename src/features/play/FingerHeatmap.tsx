import { FINGERS, STRINGS, type HeatCell } from '../../training/scale'
import { formatCents } from '../../ui/format'

const FINGER_LABELS = ['Dây buông', 'Ngón 1', 'Ngón 2', 'Ngón 3', 'Ngón 4']
const STRING_LABELS = { G: 'Dây Sol', D: 'Dây Rê', A: 'Dây La', E: 'Dây Mi' } as const

/**
 * Diverging colour: flat (cool) ← neutral → sharp (warm), saturating at ±20 cents.
 * Numbers are always printed, so colour is never the only cue.
 */
function cellStyle(cents: number) {
  const t = Math.min(1, Math.abs(cents) / 20)
  if (t < 0.15) return { background: 'rgb(245 237 225 / 0.08)' }
  const rgb = cents < 0 ? '125 180 230' : '240 140 106'
  return { background: `rgb(${rgb} / ${0.15 + 0.55 * t})` }
}

/** FR-PL-05: which string/finger combinations tend to be flat or sharp. */
export function FingerHeatmap({ cells }: { cells: readonly HeatCell[] }) {
  if (cells.length === 0) return null
  const find = (s: string, f: number) => cells.find((c) => c.string === s && c.finger === f)
  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center text-sm">
        <caption className="sr-only">Độ lệch trung bình theo dây và ngón, cent</caption>
        <thead>
          <tr className="text-xs text-ivory-faint">
            <th className="w-20 font-medium" />
            {FINGERS.map((f) => (
              <th key={f} className="font-medium">
                {FINGER_LABELS[f]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...STRINGS].reverse().map((s) => (
            <tr key={s}>
              <th className="text-left text-xs font-medium text-ivory-dim">{STRING_LABELS[s]}</th>
              {FINGERS.map((f) => {
                const cell = find(s, f)
                return (
                  <td
                    key={f}
                    className="h-12 rounded-[10px]"
                    style={cell ? cellStyle(cell.meanCents) : { background: 'rgb(0 0 0 / 0.12)' }}
                    title={
                      cell
                        ? `${STRING_LABELS[s]}, ${FINGER_LABELS[f]}: ${cell.count} nốt`
                        : undefined
                    }
                  >
                    {cell ? (
                      <>
                        <span className="display-number block text-base font-semibold">
                          {cell.meanCents > 0.5 ? '+' : cell.meanCents < -0.5 ? '−' : ''}
                          {formatCents(cell.meanCents)}
                        </span>
                        <span className="block text-[0.65rem] text-ivory-dim">
                          {cell.count} nốt
                        </span>
                      </>
                    ) : (
                      <span className="text-ivory-faint">–</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-ivory-dim">
        Số là độ lệch trung bình (cent). Ô xanh lạnh: hay non (thấp hơn ♭); ô cam: hay già (cao hơn
        ♯); ô nhạt: gần đúng.
      </p>
    </div>
  )
}
