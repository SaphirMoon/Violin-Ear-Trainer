import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react'
import { useState } from 'react'
import type { NoteSpan, TakeRecording } from '../../audio/takeRecording'
import type { RunNoteResult } from '../../training/scaleScore'
import { Segmented } from '../../ui/Segmented'
import { describeResult } from './noteStates'
import type { NoteListenMode, useTakePlayback } from './useTakePlayback'

const NOTE_MODES: { mode: NoteListenMode; label: string }[] = [
  { mode: 'mine', label: 'Bạn kéo' },
  { mode: 'reference', label: 'Nốt đúng' },
  { mode: 'alternate', label: 'Xen kẽ' },
  { mode: 'overlay', label: 'Chồng hai âm' },
]

/**
 * Listening back to the take just recorded (FR-SC-11): the whole take, optionally with the
 * in-tune notes on top, and any single note next to the in-tune note.
 */
export function TakePlayback({
  recording,
  spans,
  results,
  midis,
  a4Hz,
  selected,
  onSelect,
  playback,
  noteName,
  playedName,
}: {
  recording: TakeRecording
  spans: readonly (NoteSpan | null)[]
  results: readonly RunNoteResult[]
  midis: readonly number[]
  a4Hz: number
  selected: number | null
  onSelect: (index: number) => void
  playback: ReturnType<typeof useTakePlayback>
  noteName: (index: number) => string
  playedName: (midi: number) => string
}) {
  const [withReference, setWithReference] = useState<'mine' | 'both'>('mine')
  const span = selected === null ? null : spans[selected]
  const result = selected === null ? null : results[selected]

  return (
    <section
      aria-label="Nghe lại lượt vừa kéo"
      data-testid="take-playback"
      className="mt-5 grid gap-3 rounded-xl border p-4"
    >
      <h3 className="font-semibold">Nghe lại lượt vừa kéo</h3>
      <div className="flex flex-wrap items-end gap-3">
        {playback.playing === 'all' ? (
          <button key="stop" type="button" className="btn btn--quiet" onClick={playback.stop}>
            <Square aria-hidden="true" className="size-4" /> Dừng
          </button>
        ) : (
          <button
            key="play"
            type="button"
            className="btn btn--primary"
            onClick={() =>
              void playback.playAll(recording, spans, midis, a4Hz, withReference === 'both')
            }
          >
            <Play aria-hidden="true" className="size-4" /> Nghe lại cả lượt
          </button>
        )}
        <Segmented<'mine' | 'both'>
          label="Khi nghe cả lượt"
          options={[
            { value: 'mine', label: 'Chỉ tiếng đàn' },
            { value: 'both', label: 'Chồng nốt đúng' },
          ]}
          value={withReference}
          onChange={setWithReference}
        />
      </div>
      <p className="text-sm text-muted-foreground">
        Chồng nốt đúng: nốt nào phô sẽ nghe thấy tiếng phách (âm rung "ua ua") với nốt đúng. Bấm vào
        một nốt trên bản nhạc để nghe tiếng đàn của bạn ở nốt đó rồi nghe nốt đúng.
      </p>

      {selected !== null && result && (
        <div className="grid gap-2 border-t pt-3" data-testid="take-note">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn--quiet min-h-10 px-2"
              aria-label="Nốt trước"
              disabled={selected === 0}
              onClick={() => onSelect(selected - 1)}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </button>
            <p className="min-w-0 flex-1 text-sm font-medium sm:flex-none" aria-live="polite">
              Nốt {selected + 1}: {describeResult(result, noteName(selected), playedName)}
            </p>
            <button
              type="button"
              className="btn btn--quiet min-h-10 px-2"
              aria-label="Nốt sau"
              disabled={selected === results.length - 1}
              onClick={() => onSelect(selected + 1)}
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {NOTE_MODES.map(({ mode, label }) => (
              <button
                key={mode}
                type="button"
                className="btn btn--quiet min-h-10 px-3 text-sm"
                disabled={!span && mode !== 'reference'}
                onClick={() =>
                  void playback.playNoteAt(recording, spans, selected, midis, a4Hz, mode)
                }
              >
                {label}
              </button>
            ))}
          </div>
          {!span && (
            <p className="text-sm text-muted-foreground">
              App không nhận ra nốt này trong bản ghi, nên chỉ nghe được nốt đúng.
            </p>
          )}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Bản ghi chỉ giữ cho lượt này, không lưu vào máy và không nằm trong file sao lưu.
      </p>
    </section>
  )
}
