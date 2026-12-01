import { useId, type KeyboardEvent } from 'react'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Shown but not selectable (e.g. a locked timbre). */
  disabled?: boolean
}

/** Single-choice control styled as shadcn/ui Tabs (an accessible radio group). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const labelId = useId()
  const index = options.findIndex((o) => o.value === value)

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    for (let i = 1; i <= options.length; i++) {
      const next = options[(index + step * i + options.length * i) % options.length]!
      if (!next.disabled) {
        onChange(next.value)
        return
      }
    }
  }

  return (
    <div>
      <p id={labelId} className="mb-2 text-sm font-medium">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className="inline-flex flex-wrap gap-0.5 rounded-lg bg-muted p-[3px] text-muted-foreground"
      >
        {options.map((o) => {
          const selected = o.value === value
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={o.disabled}
              onClick={() => onChange(o.value)}
              className={
                'min-h-10 rounded-md border border-transparent px-3 text-sm font-medium transition-all ' +
                (selected
                  ? 'bg-background text-foreground shadow-sm dark:border-input dark:bg-input/30'
                  : o.disabled
                    ? 'cursor-not-allowed opacity-50'
                    : 'hover:text-foreground')
              }
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
