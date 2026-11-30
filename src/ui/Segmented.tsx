import { useId, type KeyboardEvent } from 'react'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
  /** Shown but not selectable (e.g. a locked timbre). */
  disabled?: boolean
}

/** Single-choice control rendered as a glass pill row (an accessible radio group). */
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
      <p id={labelId} className="mb-2 text-sm text-ivory-dim">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className="inline-flex flex-wrap gap-1 rounded-[16px] border border-white/12 bg-black/15 p-1"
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
                'min-h-11 rounded-[12px] px-4 text-sm font-medium transition-colors ' +
                (selected
                  ? 'bg-white/16 text-ivory shadow-[inset_0_1px_0_rgb(255_250_240/0.25)]'
                  : o.disabled
                    ? 'cursor-not-allowed text-ivory-faint'
                    : 'text-ivory-dim hover:text-ivory')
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
