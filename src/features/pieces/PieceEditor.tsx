import { FileUp, Play, Square } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { describeSignature } from '../../theory/keySignature'
import { useSettings } from '../../app/settingsStore'
import {
  parsePiece,
  pieceNotes,
  pieceNotesPerBeat,
  pieceTimelineEvents,
} from '../../theory/pieceText'
import { buildEventTimeline, clampTempo } from '../../training/rhythm'
import { Segmented } from '../../ui/Segmented'
import { Surface } from '../../ui/Surface'
import { ScoreView } from '../scales/ScoreView'
import { TempoControl } from '../scales/TempoControl'
import { useRunPlayer } from '../scales/useRunPlayer'
import type { PieceDraft } from './draft'

/** 0, then the sharps, then the flats. */
const SIGNATURES = [0, 1, 2, 3, 4, 5, 6, 7, -1, -2, -3, -4, -5, -6, -7]

const FIELD =
  'w-full rounded-lg border border-input bg-transparent px-3 py-2 text-base outline-none ' +
  'transition-colors placeholder:text-muted-foreground focus-visible:border-ring ' +
  'focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 sm:text-sm'

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Typing a piece (FR-SC-12): name, key signature, time and notes, with the score as you type. */
export function PieceEditor({
  initial,
  isNew,
  onSave,
  onCancel,
  onDelete,
  onImport,
  imported,
}: {
  initial: PieceDraft
  isNew: boolean
  /** Opens the MusicXML file picker (FR-SC-13). */
  onImport?: () => void
  /** The draft came from this file; what the import had to simplify. */
  imported?: { fileName: string; warnings: readonly string[] }
  onSave: (draft: PieceDraft) => void
  /** Leaves the editor without saving; absent when there is nothing to go back to. */
  onCancel?: () => void
  onDelete?: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = (patch: Partial<PieceDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const meter = useMemo(() => ({ beats: draft.beats }), [draft.beats])
  const parsed = useMemo(() => parsePiece(draft.text, meter), [draft.text, meter])
  const noteCount = pieceNotes(parsed.events).length
  const ok = parsed.errors.length === 0
  const titleId = useId()
  const textId = useId()
  const helpId = useId()
  const shownErrors = parsed.errors.slice(0, 4)

  // Nghe thử: hear the piece at a chosen tempo before saving it.
  const a4Hz = useSettings((s) => s.settings.a4Hz)
  const player = useRunPlayer()
  const [click, setClick] = useState(false)
  const notesPerBeat = pieceNotesPerBeat(parsed.events)
  const bpm = clampTempo(draft.bpm, notesPerBeat)
  const { stop: stopPlayer } = player
  // A changed piece no longer matches what is playing.
  useEffect(() => stopPlayer(), [parsed, stopPlayer])
  const listen = () => {
    const timeline = buildEventTimeline(pieceTimelineEvents(parsed.events), {
      bpm,
      notesPerBeat,
      meter,
    })
    void player.play({
      timeline,
      midis: pieceNotes(parsed.events).map((n) => n.midi),
      a4Hz,
      model: true,
      clicks: click ? 'all' : 'countIn',
    })
  }

  return (
    <Surface className="grid gap-5 p-5 sm:p-6" data-testid="piece-editor">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{isNew ? 'Thêm bài' : 'Sửa bài'}</h2>
        {onImport && (
          <button type="button" className="btn btn--quiet" onClick={onImport}>
            <FileUp aria-hidden="true" className="size-4" /> Nhập file MusicXML
          </button>
        )}
      </div>
      {imported && (
        <div className="grid gap-1.5 text-sm" data-testid="import-report">
          <p>
            Đã đọc “{imported.fileName}”. Kiểm tra bản nhạc xem trước với bản gốc rồi bấm Lưu bài.
          </p>
          {imported.warnings.length > 0 && (
            <ul className="grid list-disc gap-1 pl-5 text-caution">
              {imported.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="grid gap-2" htmlFor={titleId}>
          <span className="text-sm font-medium">Tên bài</span>
          <input
            id={titleId}
            className={FIELD}
            value={draft.title}
            maxLength={80}
            placeholder="Ví dụ: Hohmann 31, thế 3"
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm font-medium">Hoá biểu</span>
          <NativeSelect
            className="[&_select]:h-10"
            value={draft.keySignature}
            onChange={(e) => set({ keySignature: Number(e.target.value) })}
          >
            {SIGNATURES.map((f) => (
              <option key={f} value={f}>
                {capitalize(describeSignature(f))}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      <Segmented
        label="Nhịp"
        options={[
          { value: '2', label: '2/4' },
          { value: '3', label: '3/4' },
          { value: '4', label: '4/4' },
        ]}
        value={String(draft.beats) as '2' | '3' | '4'}
        onChange={(v) => set({ beats: Number(v) as 2 | 3 | 4 })}
      />
      <div className="grid gap-2">
        <label className="text-sm font-medium" htmlFor={textId}>
          Nốt
        </label>
        <textarea
          id={textId}
          className={`${FIELD} min-h-32 font-mono leading-relaxed`}
          value={draft.text}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-describedby={helpId}
          aria-invalid={!ok && draft.text.trim() !== ''}
          placeholder="C4 E4 G4:2 | E4 G4 C5:2 | G4:8 C5:8 E5 G5 E5 |"
          onChange={(e) => set({ text: e.target.value })}
        />
        <ul id={helpId} className="grid gap-1 text-sm text-muted-foreground">
          <li>
            Mỗi nốt là tên nốt và số quãng 8, cách nhau bằng dấu cách: C4 là Đô giữa, A4 là dây La
            buông. Gõ được cả Đô Rê Mi Fa Sol La Si, thêm # là thăng, b là giáng (F#5, Sib4).
          </li>
          <li>
            Trường độ sau dấu hai chấm: :1 tròn, :2 trắng, :2. trắng chấm, :4. đen chấm, :8 móc đơn.
            Không gõ gì là nốt đen. Dấu lặng là -, ví dụ -:2.
          </li>
          <li>| là vạch nhịp, không bắt buộc. Có vạch nhịp thì app kiểm tra mỗi ô đủ phách.</li>
          <li>
            ~ sau nốt là dấu nối sang nốt sau cùng cao độ, ví dụ E4:2~ | E4:8: kéo và chấm như một
            nốt dài.
          </li>
          <li>
            Gõ đúng nốt sẽ kéo: bài có F♯ ở hoá biểu thì gõ F#. Nếu quên, bản nhạc hiện dấu bình ♮
            trước nốt đó.
          </li>
        </ul>
      </div>

      {shownErrors.length > 0 && draft.text.trim() !== '' && (
        <ul className="grid gap-1 text-sm text-sharp" data-testid="piece-errors">
          {shownErrors.map((e, i) => (
            <li key={i}>
              {e.position > 0 ? `Chỗ thứ ${e.position}: ` : ''}
              {e.message}
            </li>
          ))}
          {parsed.errors.length > shownErrors.length && (
            <li>Còn {parsed.errors.length - shownErrors.length} lỗi nữa.</li>
          )}
        </ul>
      )}
      {noteCount > 0 && (
        <div className="grid gap-2">
          <p className="text-sm text-muted-foreground">Xem trước: {noteCount} nốt</p>
          <ScoreView
            events={parsed.events}
            meter={meter}
            keySignature={draft.keySignature}
            title={draft.title || 'bài mới'}
            current={player.current}
          />
          <div className="mt-2 grid gap-4" data-testid="piece-listen">
            <TempoControl
              bpm={bpm}
              notesPerBeat={notesPerBeat}
              click={click}
              fixedNotesPerBeat
              disabled={player.active}
              onChange={(patch) => {
                if (patch.bpm !== undefined) set({ bpm: patch.bpm })
                if (patch.click !== undefined) setClick(patch.click)
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              {player.active ? (
                <button
                  key="stop"
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => stopPlayer()}
                >
                  <Square aria-hidden="true" className="size-4" /> Dừng
                </button>
              ) : (
                <button
                  key="play"
                  type="button"
                  className="btn btn--quiet"
                  disabled={!ok}
                  onClick={listen}
                >
                  <Play aria-hidden="true" className="size-4" /> Nghe thử
                </button>
              )}
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {player.active
                  ? player.current === null
                    ? 'Đếm vào…'
                    : `Nốt ${player.current + 1}/${noteCount}`
                  : ok
                    ? 'Nghe cả bài ở tempo này để so với bản gốc. Tempo được lưu cùng bài.'
                    : 'Sửa các lỗi ở trên để nghe thử.'}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!ok}
          onClick={() => onSave({ ...draft, title: draft.title.trim() || 'Bài chưa đặt tên' })}
        >
          Lưu bài
        </button>
        {onCancel && (
          <button type="button" className="btn btn--quiet" onClick={onCancel}>
            Huỷ
          </button>
        )}
        {onDelete &&
          (confirmDelete ? (
            <span className="flex flex-wrap items-center gap-3" key="confirm">
              <span className="text-sm">Xoá bài này và các lượt đã kéo?</span>
              <button type="button" className="btn btn--quiet text-sharp" onClick={onDelete}>
                Xoá hẳn
              </button>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => setConfirmDelete(false)}
              >
                Không xoá
              </button>
            </span>
          ) : (
            <button
              key="delete"
              type="button"
              className="btn btn--quiet sm:ml-auto"
              onClick={() => setConfirmDelete(true)}
            >
              Xoá bài
            </button>
          ))}
      </div>
    </Surface>
  )
}
