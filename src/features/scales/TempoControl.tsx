import { Minus, Plus } from 'lucide-react'
import { BPM_STEP, MIN_BPM, clampTempo, maxBpm } from '../../training/rhythm'
import { Segmented } from '../../ui/Segmented'

/** Tempo 30–160 BPM with −/+ and a slider, notes per beat, metronome on/off (FR-SC-07). */
export function TempoControl({
  bpm,
  notesPerBeat,
  click,
  fixedNotesPerBeat = false,
  disabled = false,
  onChange,
}: {
  bpm: number
  notesPerBeat: 1 | 2
  click: boolean
  /** A piece has its own note lengths: no notes-per-beat choice, the beat length is shown. */
  fixedNotesPerBeat?: boolean
  disabled?: boolean
  onChange: (patch: { bpm?: number; notesPerBeat?: 1 | 2; click?: boolean }) => void
}) {
  const top = maxBpm(notesPerBeat)
  const value = clampTempo(bpm, notesPerBeat)
  const set = (next: number) => onChange({ bpm: clampTempo(next, notesPerBeat) })
  const noteSeconds = 60 / value / (fixedNotesPerBeat ? 1 : notesPerBeat)

  return (
    <div className="grid gap-5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <div>
        <p id="tempo-label" className="mb-2 text-sm font-medium">
          Tempo
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="btn btn--quiet w-12 px-0"
            aria-label="Chậm hơn"
            disabled={disabled || value <= MIN_BPM}
            onClick={() => set(value - BPM_STEP)}
          >
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <output
            aria-live="polite"
            data-testid="tempo-value"
            className="display-number min-w-[4.5ch] text-center text-2xl font-semibold"
          >
            {value}
          </output>
          <button
            type="button"
            className="btn btn--quiet w-12 px-0"
            aria-label="Nhanh hơn"
            disabled={disabled || value >= top}
            onClick={() => set(value + BPM_STEP)}
          >
            <Plus aria-hidden="true" className="size-4" />
          </button>
          <span className="text-sm text-muted-foreground">BPM</span>
        </div>
        <input
          type="range"
          aria-labelledby="tempo-label"
          min={MIN_BPM}
          max={top}
          step={1}
          value={value}
          disabled={disabled}
          onChange={(e) => set(Number(e.target.value))}
          className="mt-3 h-6 w-full max-w-sm accent-primary"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          {fixedNotesPerBeat ? 'Mỗi phách' : 'Mỗi nốt'}{' '}
          {noteSeconds.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} giây
          {notesPerBeat === 2 && value >= top
            ? fixedNotesPerBeat
              ? ' (nhanh nhất cho móc đơn)'
              : ' (nhanh nhất cho 2 nốt/phách)'
            : ''}
        </p>
      </div>
      {!fixedNotesPerBeat && (
        <Segmented
          label="Nốt mỗi phách"
          options={[
            { value: '1', label: '1 nốt', disabled },
            { value: '2', label: '2 nốt', disabled },
          ]}
          value={String(notesPerBeat) as '1' | '2'}
          onChange={(v) => {
            const npb = v === '2' ? 2 : 1
            onChange({ notesPerBeat: npb, bpm: clampTempo(value, npb) })
          }}
        />
      )}
      <Segmented
        label="Gõ nhịp"
        options={[
          { value: 'on', label: 'Bật', disabled },
          { value: 'off', label: 'Tắt', disabled },
        ]}
        value={click ? 'on' : 'off'}
        onChange={(v) => onChange({ click: v === 'on' })}
      />
    </div>
  )
}
