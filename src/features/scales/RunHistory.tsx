import type { ScaleRunRecord } from '../../db/schema'
import { formatCents } from '../../ui/format'

const MODE_LABELS: Record<ScaleRunRecord['mode'], string> = {
  along: 'Kéo cùng',
  self: 'Tự kéo',
}

function when(ms: number): string {
  return new Date(ms).toLocaleString('vi-VN', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The latest takes of the selected run (FR-SC-09). */
export function RunHistory({ takes }: { takes: readonly ScaleRunRecord[] }) {
  if (takes.length === 0) {
    return <p className="text-sm text-muted-foreground">Chưa có lượt nào cho bài này.</p>
  }
  return (
    <ol className="grid gap-1.5 text-sm" aria-label="Các lượt gần nhất">
      {takes.map((t) => {
        const total = t.notes.length
        return (
          <li
            key={t.id}
            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-border pb-1.5 last:border-0"
          >
            <span className="min-w-[8.5ch] text-muted-foreground">{when(t.createdAt)}</span>
            <span className="font-medium">
              {MODE_LABELS[t.mode]}
              {t.mode === 'along' && t.accompaniment === 'click' ? ' (chỉ nhịp)' : ''}
            </span>
            <span className="text-muted-foreground">
              {t.bpm} BPM · {t.notesPerBeat} nốt/phách
            </span>
            <span className="display-number">
              {t.counts.ok}/{total} đúng
            </span>
            {t.counts.flat + t.counts.sharp > 0 && (
              <span className="text-muted-foreground">{t.counts.flat + t.counts.sharp} phô</span>
            )}
            {t.counts.wrong > 0 && (
              <span className="text-muted-foreground">{t.counts.wrong} sai nốt</span>
            )}
            {t.counts.missed > 0 && (
              <span className="text-muted-foreground">{t.counts.missed} bỏ sót</span>
            )}
            {t.meanAbsCents !== null && (
              <span className="text-muted-foreground">
                lệch TB {formatCents(t.meanAbsCents)} cent
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
