import type { ScaleRunRecord } from '../../db/schema'
import { compareRuns, type RunNoteResult, type RunSummary } from '../../training/scaleScore'
import { formatCents } from '../../ui/format'
import { NOTE_STATE_COLORS, signedCents } from './noteStates'

const LEGEND = [
  { state: 'ok', label: 'Đúng' },
  { state: 'flat', label: 'Non (thấp hơn ♭)' },
  { state: 'sharp', label: 'Già (cao hơn ♯)' },
  { state: 'wrong', label: 'Sai nốt' },
  { state: 'missed', label: 'Bỏ sót' },
] as const

export function ResultLegend() {
  return (
    <ul
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      aria-label="Chú thích màu"
    >
      {LEGEND.map((l) => (
        <li key={l.state} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-full"
            style={{ background: NOTE_STATE_COLORS[l.state] }}
          />
          {l.label}
        </li>
      ))}
    </ul>
  )
}

function WorstNote({ name, result }: { name: string; result: RunNoteResult }) {
  return (
    <>
      {name}{' '}
      <span className="display-number" style={{ color: NOTE_STATE_COLORS[result.status] }}>
        {signedCents(result.cents!)}
      </span>{' '}
      <span className="text-muted-foreground">{result.status === 'flat' ? 'non ♭' : 'già ♯'}</span>
    </>
  )
}

/** Summary after a take (FR-SC-08): counts, mean deviation, worst notes, previous take. */
export function RunResult({
  results,
  summary,
  previous,
  noteName,
  playedName,
  onPickNote,
}: {
  results: readonly RunNoteResult[]
  summary: RunSummary
  previous: ScaleRunRecord | null
  noteName: (index: number) => string
  playedName: (midi: number) => string
  /** Listens back to a note (FR-SC-11); makes the worst notes buttons. */
  onPickNote?: (index: number) => void
}) {
  const { counts, total } = summary
  const stats = [
    { label: 'Đúng', value: `${counts.ok}/${total}`, testId: 'run-ok' },
    { label: 'Phô (non / già)', value: `${counts.flat} / ${counts.sharp}`, testId: 'run-off' },
    { label: 'Sai nốt', value: String(counts.wrong), testId: 'run-wrong' },
    { label: 'Bỏ sót', value: String(counts.missed), testId: 'run-missed' },
    {
      label: 'Lệch trung bình',
      value: summary.meanAbsCents === null ? '–' : `${formatCents(summary.meanAbsCents)} cent`,
      testId: 'run-mean',
    },
  ]
  const wrong = results
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.status === 'wrong')
    .slice(0, 5)
  const comparison = previous ? compareRuns(summary, previous) : null

  return (
    <section aria-label="Kết quả lượt vừa kéo" className="mt-5 grid gap-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd data-testid={s.testId} className="display-number m-0 text-2xl font-semibold">
              {s.value}
            </dd>
          </div>
        ))}
      </dl>
      {summary.worst.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium">Các nốt lệch nhất</h3>
          <ul className="flex flex-wrap gap-2 text-sm" data-testid="run-worst">
            {summary.worst.map((i) => {
              const r = results[i]!
              return (
                <li
                  key={i}
                  className="rounded-md border"
                  style={{ borderColor: NOTE_STATE_COLORS[r.status] }}
                >
                  {onPickNote ? (
                    <button
                      type="button"
                      className="px-2 py-1 hover:underline"
                      title="Nghe lại nốt này"
                      onClick={() => onPickNote(i)}
                    >
                      <WorstNote name={noteName(i)} result={r} />
                    </button>
                  ) : (
                    <span className="inline-block px-2 py-1">
                      <WorstNote name={noteName(i)} result={r} />
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {wrong.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-medium">Sai nốt</h3>
          <ul className="grid gap-0.5 text-sm text-muted-foreground">
            {wrong.map(({ r, i }) => (
              <li key={i}>
                Nốt {i + 1} ({noteName(i)}): bạn kéo {playedName(r.playedMidi!)}
              </li>
            ))}
            {counts.wrong > wrong.length && <li>… và {counts.wrong - wrong.length} nốt khác</li>}
          </ul>
        </div>
      )}
      {comparison && (
        <p className="text-sm text-muted-foreground" data-testid="run-compare">
          So với lượt trước:{' '}
          {comparison.okDelta === 0
            ? 'số nốt đúng như cũ'
            : `${comparison.okDelta > 0 ? 'thêm' : 'bớt'} ${Math.abs(comparison.okDelta)} nốt đúng`}
          {comparison.meanAbsDelta !== null &&
            Math.round(comparison.meanAbsDelta) !== 0 &&
            `, lệch trung bình ${comparison.meanAbsDelta < 0 ? 'giảm' : 'tăng'} ${formatCents(comparison.meanAbsDelta)} cent`}
          .
        </p>
      )}
      <ResultLegend />
    </section>
  )
}
