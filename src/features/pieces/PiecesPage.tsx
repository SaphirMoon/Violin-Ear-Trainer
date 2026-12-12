import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { useSettings } from '../../app/settingsStore'
import { routeInfo } from '../../app/routes'
import { getDatabase } from '../../db/db'
import { addPiece, deletePiece, listPieces, updatePiece } from '../../db/repo'
import { PIECE_TONIC, type PiecePrefs, type PieceRecord } from '../../db/schema'
import { parsePiece, pieceNotes, pieceNotesPerBeat } from '../../theory/pieceText'
import { buildEventTimeline, clampTempo, DEFAULT_BPM } from '../../training/rhythm'
import { PageHeader } from '../../ui/PageHeader'
import { Surface } from '../../ui/Surface'
import { AlongChoice } from '../scales/AlongChoice'
import { RunPractice, type Accompaniment, type PracticeRun } from '../scales/RunPractice'
import { TempoControl } from '../scales/TempoControl'
import { EMPTY_DRAFT, draftOf, type PieceDraft } from './draft'
import { PieceEditor } from './PieceEditor'

const DEFAULT_PREFS: PiecePrefs = { click: true, along: 'full' }

type Editing = { id: string | null; draft: PieceDraft } | null

/** "Bài riêng": pieces typed by the player, practised like a Chạy gam run (FR-SC-12). */
export function PiecesPage() {
  const info = routeInfo('pieces')
  const piecePrefs = useSettings((s) => s.settings.piecePrefs)
  const record = useSettings((s) => s.record)
  const prefs = { ...DEFAULT_PREFS, ...piecePrefs }
  const setPrefs = (patch: Partial<PiecePrefs>) =>
    void record({ piecePrefs: { ...prefs, ...patch } })
  const pieces = useLiveQuery(() => listPieces(getDatabase()), [])
  const [editing, setEditing] = useState<Editing>(null)
  const [busy, setBusy] = useState(false)

  const piece = pieces?.find((p) => p.id === prefs.pieceId) ?? pieces?.[0] ?? null

  const save = async (draft: PieceDraft) => {
    const db = getDatabase()
    if (editing?.id) {
      await updatePiece(db, editing.id, draft)
      setPrefs({ pieceId: editing.id })
    } else {
      const added = await addPiece(db, { ...draft, bpm: DEFAULT_BPM })
      setPrefs({ pieceId: added.id })
    }
    setEditing(null)
  }

  const remove = async (id: string) => {
    await deletePiece(getDatabase(), id)
    setPrefs({ pieceId: undefined })
    setEditing(null)
  }

  if (pieces === undefined) return <PageHeader heading={info.heading} summary={info.summary} />

  // No piece yet: straight to typing the first one.
  const shownEditing: Editing = editing ?? (piece ? null : { id: null, draft: EMPTY_DRAFT })

  return (
    <>
      <PageHeader heading={info.heading} summary={info.summary} />
      {shownEditing ? (
        <PieceEditor
          key={shownEditing.id ?? 'new'}
          initial={shownEditing.draft}
          isNew={shownEditing.id === null}
          onSave={(d) => void save(d)}
          onCancel={piece ? () => setEditing(null) : undefined}
          onDelete={shownEditing.id ? () => void remove(shownEditing.id!) : undefined}
        />
      ) : (
        piece && (
          <PiecePractice
            piece={piece}
            pieces={pieces}
            prefs={prefs}
            busy={busy}
            onBusyChange={setBusy}
            onPick={(id) => setPrefs({ pieceId: id })}
            onPrefs={setPrefs}
            onEdit={() => setEditing({ id: piece.id, draft: draftOf(piece) })}
            onAdd={() => setEditing({ id: null, draft: EMPTY_DRAFT })}
          />
        )
      )}
    </>
  )
}

function PiecePractice({
  piece,
  pieces,
  prefs,
  busy,
  onBusyChange,
  onPick,
  onPrefs,
  onEdit,
  onAdd,
}: {
  piece: PieceRecord
  pieces: readonly PieceRecord[]
  prefs: PiecePrefs
  busy: boolean
  onBusyChange: (busy: boolean) => void
  onPick: (id: string) => void
  onPrefs: (patch: Partial<PiecePrefs>) => void
  onEdit: () => void
  onAdd: () => void
}) {
  const meter = useMemo(() => ({ beats: piece.beats }), [piece.beats])
  const parsed = useMemo(() => parsePiece(piece.text, meter), [piece.text, meter])
  const notesPerBeat = pieceNotesPerBeat(parsed.events)
  const bpm = clampTempo(piece.bpm, notesPerBeat)
  const accompaniment: Accompaniment = prefs.along === 'click' ? 'click' : 'full'

  const practice = useMemo<PracticeRun>(
    () => ({
      tonic: PIECE_TONIC,
      pattern: piece.id,
      title: piece.title,
      notes: pieceNotes(parsed.events),
      events: parsed.events,
      meter,
      keySignature: piece.keySignature,
      timeline: buildEventTimeline(
        parsed.events.map((e) => ({ beats: e.beats, rest: e.note === null })),
        { bpm, notesPerBeat, meter },
      ),
    }),
    [piece.id, piece.title, piece.keySignature, parsed.events, meter, bpm, notesPerBeat],
  )

  return (
    <>
      <Surface className="grid gap-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 basis-full gap-2 sm:basis-auto">
            <span className="text-sm font-medium">Bài</span>
            <NativeSelect
              className="w-full sm:min-w-64 [&_select]:h-10"
              value={piece.id}
              disabled={busy}
              onChange={(e) => onPick(e.target.value)}
            >
              {pieces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </NativeSelect>
          </label>
          <button type="button" className="btn btn--quiet" disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden="true" className="size-4" /> Sửa bài
          </button>
          <button type="button" className="btn btn--quiet" disabled={busy} onClick={onAdd}>
            <Plus aria-hidden="true" className="size-4" /> Thêm bài
          </button>
        </div>
        {parsed.errors.length > 0 ? (
          <p className="text-sm text-sharp">
            Bài này có chỗ app không đọc được. Bấm Sửa bài để xem và sửa.
          </p>
        ) : (
          <>
            <TempoControl
              bpm={bpm}
              notesPerBeat={notesPerBeat}
              click={prefs.click}
              fixedNotesPerBeat
              disabled={busy}
              onChange={(patch) => {
                if (patch.bpm !== undefined) {
                  void updatePiece(getDatabase(), piece.id, { bpm: patch.bpm })
                }
                if (patch.click !== undefined) onPrefs({ click: patch.click })
              }}
            />
            <AlongChoice
              value={accompaniment}
              disabled={busy}
              onChange={(v) => onPrefs({ along: v })}
            />
          </>
        )}
      </Surface>

      {parsed.errors.length === 0 && (
        <RunPractice
          run={practice}
          bpm={bpm}
          notesPerBeat={notesPerBeat}
          click={prefs.click}
          accompaniment={accompaniment}
          onBusyChange={onBusyChange}
        />
      )}
    </>
  )
}
