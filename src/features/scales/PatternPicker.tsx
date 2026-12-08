import type { KeyboardEvent } from 'react'
import {
  PATTERN_GROUPS,
  PATTERN_GROUP_LABELS,
  SCALE_PATTERNS,
  type CatalogueEntry,
  type ScalePatternId,
} from '../../theory/scales'

/** The runs of a key, grouped Trưởng / Thứ / Rải hợp âm, as one radio group. */
export function PatternPicker({
  entries,
  value,
  onChange,
  disabled = false,
}: {
  entries: readonly CatalogueEntry[]
  value: ScalePatternId
  onChange: (id: ScalePatternId) => void
  disabled?: boolean
}) {
  const ids = PATTERN_GROUPS.flatMap((g) =>
    entries.filter((e) => SCALE_PATTERNS[e.pattern].group === g).map((e) => e.pattern),
  )

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] ?? 0
    if (!step || disabled) return
    e.preventDefault()
    const next = ids[(ids.indexOf(value) + step + ids.length) % ids.length]!
    onChange(next)
    document.getElementById(`pattern-${next}`)?.focus()
  }

  return (
    <div>
      <p id="pattern-label" className="mb-2 text-sm font-medium">
        Bài
      </p>
      <div
        role="radiogroup"
        aria-labelledby="pattern-label"
        onKeyDown={onKeyDown}
        className="grid gap-3 sm:grid-cols-3"
      >
        {PATTERN_GROUPS.map((group) => (
          <div key={group}>
            <p className="mb-1.5 text-xs text-muted-foreground">{PATTERN_GROUP_LABELS[group]}</p>
            <div className="flex flex-wrap gap-1.5 sm:flex-col">
              {entries
                .filter((e) => SCALE_PATTERNS[e.pattern].group === group)
                .map((e) => {
                  const selected = e.pattern === value
                  return (
                    <button
                      key={e.pattern}
                      id={`pattern-${e.pattern}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      disabled={disabled}
                      onClick={() => onChange(e.pattern)}
                      className={
                        'min-h-10 rounded-md border px-3 text-left text-sm font-medium transition-colors disabled:opacity-50 ' +
                        (selected
                          ? 'border-primary bg-primary/10 text-foreground dark:border-sidebar-primary dark:bg-sidebar-primary/15'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground dark:bg-input/30')
                      }
                    >
                      {SCALE_PATTERNS[e.pattern].label}
                    </button>
                  )
                })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
