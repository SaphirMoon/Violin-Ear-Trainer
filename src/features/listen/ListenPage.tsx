import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Minus, Pause, Play, Plus, SkipBack, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { NativeSelect } from '@/components/ui/native-select'
import { useSettings } from '../../app/settingsStore'
import { routeInfo } from '../../app/routes'
import { getDatabase } from '../../db/db'
import { addScore, deleteScore, listScores, updateScore } from '../../db/repo'
import type { ScoreFileRecord } from '../../db/schema'
import { scoreText, ScoreImportError } from '../../import/musicXml'
import { measureAt, parseScore, secondsAt, type Score } from '../../import/score'
import { PageHeader } from '../../ui/PageHeader'
import { Surface } from '../../ui/Surface'
import { PianoRoll } from './PianoRoll'
import { useScorePlayer } from './useScorePlayer'

const SCORE_FILES =
  '.musicxml,.mxl,.xml,application/vnd.recordare.musicxml+xml,application/vnd.recordare.musicxml'

/** Tempo limits, as a share of the written tempo. */
const SLOWEST = 0.25
const FASTEST = 2

function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** "Nghe bản nhạc": open MusicXML scores, piano and multi-part ones included, and play them. */
export function ListenPage() {
  const info = routeInfo('listen')
  const scoreId = useSettings((s) => s.settings.listenScoreId)
  const record = useSettings((s) => s.record)
  const scores = useLiveQuery(() => listScores(getDatabase()), [])
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)

  const current = scores?.find((s) => s.id === scoreId) ?? scores?.[scores.length - 1] ?? null

  const importFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setReading(true)
    try {
      const xml = await scoreText(new Uint8Array(await file.arrayBuffer()))
      const parsed = parseScore(xml, file.name)
      const added = await addScore(getDatabase(), {
        title: parsed.title,
        fileName: file.name,
        xml,
      })
      void record({ listenScoreId: added.id })
    } catch (e) {
      setError(
        e instanceof ScoreImportError
          ? e.message
          : 'Không đọc được file này. Hãy thử xuất lại từ phần mềm chép nhạc dạng MusicXML.',
      )
    } finally {
      setReading(false)
    }
  }

  return (
    <>
      <PageHeader heading={info.heading} summary={info.summary} />
      <input
        ref={fileInput}
        type="file"
        accept={SCORE_FILES}
        className="sr-only"
        aria-label="Chọn file MusicXML để nghe"
        tabIndex={-1}
        onChange={(e) => {
          void importFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Surface className="grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
          {current && scores && (
            <label className="grid min-w-0 basis-full gap-2 sm:basis-auto">
              <span className="text-sm font-medium">Bản nhạc</span>
              <NativeSelect
                className="w-full sm:min-w-72 [&_select]:h-10"
                value={current.id}
                onChange={(e) => void record({ listenScoreId: e.target.value })}
              >
                {scores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          <button
            type="button"
            className={current ? 'btn btn--quiet' : 'btn btn--primary'}
            disabled={reading}
            onClick={() => fileInput.current?.click()}
          >
            <FileUp aria-hidden="true" className="size-4" />
            {reading ? 'Đang đọc file…' : 'Mở file MusicXML'}
          </button>
        </div>
        {!current && scores !== undefined && (
          <p className="text-sm text-muted-foreground">
            Mở một file .musicxml, .xml hoặc .mxl (xuất từ MuseScore, Finale, Sibelius…). App đọc
            mọi bè, cả hai tay của piano, rồi phát bằng tiếng piano. Bè violin phát bằng tiếng
            violin. Bản nhạc được lưu trong máy để nghe lại.
          </p>
        )}
        {error && (
          <p className="text-sm text-sharp" role="alert" data-testid="listen-error">
            {error}
          </p>
        )}
      </Surface>
      {current && <ScorePlayer key={current.id} file={current} />}
    </>
  )
}

function ScorePlayer({ file }: { file: ScoreFileRecord }) {
  const a4Hz = useSettings((s) => s.settings.a4Hz)
  const record = useSettings((s) => s.record)
  const parsed = useMemo(() => {
    try {
      return { score: parseScore(file.xml, file.fileName), error: null }
    } catch (e) {
      return {
        score: null,
        error: e instanceof ScoreImportError ? e.message : 'Không đọc được bản nhạc này.',
      }
    }
  }, [file.xml, file.fileName])
  const score: Score | null = parsed.score
  const player = useScorePlayer(score)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Shown at once and saved in the background (the player is mounted per score).
  const [mutedList, setMutedList] = useState(file.muted ?? [])
  const [chosenBpm, setChosenBpm] = useState(file.bpm)
  const muted = useMemo(() => new Set(mutedList), [mutedList])
  const { setMuted } = player
  useEffect(() => setMuted(muted), [muted, setMuted])

  // Position text, refreshed when it changes (not every frame).
  const [where, setWhere] = useState({ bar: 0, seconds: 0 })
  const { subscribe, position } = player
  const baseBpm = score?.tempos[0]?.bpm ?? 100
  const low = Math.max(10, Math.round(baseBpm * SLOWEST))
  const high = Math.round(baseBpm * FASTEST)
  const bpm = Math.min(high, Math.max(low, Math.round(chosenBpm ?? baseBpm)))
  const speed = bpm / baseBpm
  useEffect(() => {
    if (!score) return
    const update = () => {
      const q = position.current
      const next = {
        bar: measureAt(score.measures, q),
        seconds: Math.floor(secondsAt(score.tempos, q, speed)),
      }
      setWhere((w) => (w.bar === next.bar && w.seconds === next.seconds ? w : next))
    }
    update()
    return subscribe(update)
  }, [score, subscribe, position, speed])

  if (!score) {
    return (
      <Surface className="mt-4 p-5 sm:p-6">
        <p className="text-sm text-sharp">{parsed.error}</p>
      </Surface>
    )
  }

  const total = secondsAt(score.tempos, score.length, speed)
  const playFrom = (q: number, s = speed) => void player.play({ from: q, speed: s, a4Hz })
  const setBpm = (next: number) => {
    const value = Math.min(high, Math.max(low, Math.round(next)))
    setChosenBpm(value)
    void updateScore(getDatabase(), file.id, { bpm: value })
    // Keep playing at the new tempo from where it is.
    if (player.playing) playFrom(position.current, value / baseBpm)
  }
  const seek = (q: number) => {
    player.seek(q)
    if (player.playing) playFrom(player.position.current)
  }
  const toggleTrack = (track: number) => {
    const next = new Set(muted)
    if (next.has(track)) next.delete(track)
    else next.add(track)
    setMutedList([...next])
    void updateScore(getDatabase(), file.id, { muted: [...next] })
  }
  const bars = score.measures

  return (
    <>
      <Surface className="mt-4 grid gap-5 p-4 sm:p-6" data-testid="score-player">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">{score.title}</h2>
          <p className="text-sm text-muted-foreground">
            {score.tracks.length} khuông · {bars.length} ô nhịp · {clock(total)}
          </p>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Nghe bè nào</legend>
          <div className="flex flex-wrap gap-2">
            {score.tracks.map((t, i) => (
              <label
                key={i}
                className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-[:checked]:border-primary"
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={!muted.has(i)}
                  onChange={() => toggleTrack(i)}
                />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2">
          <p id="listen-tempo" className="text-sm font-medium">
            Tempo
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn--quiet w-12 px-0"
              aria-label="Chậm hơn"
              disabled={bpm <= low}
              onClick={() => setBpm(bpm - 2)}
            >
              <Minus aria-hidden="true" className="size-4" />
            </button>
            <output
              aria-live="polite"
              data-testid="listen-bpm"
              className="display-number min-w-[4.5ch] text-center text-2xl font-semibold"
            >
              {bpm}
            </output>
            <button
              type="button"
              className="btn btn--quiet w-12 px-0"
              aria-label="Nhanh hơn"
              disabled={bpm >= high}
              onClick={() => setBpm(bpm + 2)}
            >
              <Plus aria-hidden="true" className="size-4" />
            </button>
            <span className="text-sm text-muted-foreground">
              BPM · {Math.round(speed * 100)}% tempo {score.tempoFromFile ? 'gốc' : 'mặc định'}{' '}
              {baseBpm}
            </span>
            {bpm !== Math.round(baseBpm) && (
              <button
                type="button"
                className="btn btn--quiet min-h-10 text-sm"
                onClick={() => setBpm(baseBpm)}
              >
                Về tempo gốc
              </button>
            )}
          </div>
          <input
            type="range"
            aria-labelledby="listen-tempo"
            min={low}
            max={high}
            step={1}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="h-6 w-full max-w-sm accent-primary"
          />
          {score.tempos.length > 1 && (
            <p className="text-xs text-muted-foreground">
              Bài có {score.tempos.length} chỗ đổi tempo; các chỗ đó đổi theo cùng tỉ lệ.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {player.playing ? (
            <button key="pause" type="button" className="btn btn--primary" onClick={player.pause}>
              <Pause aria-hidden="true" className="size-4" /> Tạm dừng
            </button>
          ) : (
            <button
              key="play"
              type="button"
              className="btn btn--primary"
              onClick={() => playFrom(position.current)}
            >
              <Play aria-hidden="true" className="size-4" /> Phát
            </button>
          )}
          <button type="button" className="btn btn--quiet" onClick={() => seek(0)}>
            <SkipBack aria-hidden="true" className="size-4" /> Về đầu
          </button>
          <span className="text-sm text-muted-foreground" data-testid="listen-position">
            Ô nhịp {bars[where.bar]?.number ?? 1} ({where.bar + 1}/{bars.length}) ·{' '}
            {clock(where.seconds)} / {clock(total)}
          </span>
        </div>

        <PianoRoll
          score={score}
          position={position}
          subscribe={subscribe}
          muted={muted}
          onSeek={seek}
        />
        <label className="grid gap-2 text-sm">
          <span className="font-medium">Đến ô nhịp</span>
          <input
            type="range"
            min={0}
            max={bars.length - 1}
            step={1}
            value={where.bar}
            onChange={(e) => seek(bars[Number(e.target.value)]!.start)}
            className="h-6 w-full accent-primary"
          />
        </label>

        {score.warnings.length > 0 && (
          <ul className="grid list-disc gap-1 pl-5 text-sm text-caution">
            {score.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </Surface>

      <Surface variant="card" className="mt-4 flex flex-wrap items-center gap-3 p-4 sm:p-6">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">File: {file.fileName}</p>
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-3" key="confirm">
            <span className="text-sm">Xoá bản nhạc này khỏi máy?</span>
            <button
              type="button"
              className="btn btn--quiet text-sharp"
              onClick={() => {
                player.pause()
                void deleteScore(getDatabase(), file.id)
                void record({ listenScoreId: undefined })
              }}
            >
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
            className="btn btn--quiet"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden="true" className="size-4" /> Xoá bản nhạc
          </button>
        )}
      </Surface>
    </>
  )
}
