import { useLiveQuery } from 'dexie-react-hooks'
import { Check, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { recordScaleTake } from '../../app/sessionStore'
import { getDatabase } from '../../db/db'
import type { KeyId } from '../../theory/keys'
import { formatNote, spellMidi, type NoteNaming } from '../../theory/notes'
import { hzFromCents, midiToHz } from '../../theory/pitch'
import { spellInKey } from '../../theory/keys'
import type { TraceSample } from '../../training/heldNote'
import { TUNER_ZONE_COLORS, tunerZone } from '../../training/judgement'
import {
  alignToScale,
  fingerHeatmap,
  scaleNotes,
  scoreScale,
  segmentNotes,
  type ScaleNoteResult,
  type ScaleOctaves,
} from '../../training/scale'
import { formatCents } from '../../ui/format'
import { Surface } from '../../ui/Surface'
import { useHotkeys } from '../../ui/useHotkeys'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'
import { FingerHeatmap } from './FingerHeatmap'

function signed(c: number) {
  const r = Math.round(c)
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0'
}

/** FR-PL-05: play a scale; each note is scored after you finish. */
export function ScalePractice({
  keyId,
  octaves,
  a4Hz,
  naming,
  onExit,
}: {
  keyId: KeyId
  octaves: ScaleOctaves
  a4Hz: number
  naming: NoteNaming
  onExit: () => void
}) {
  const expected = useMemo(() => scaleNotes(keyId, octaves), [keyId, octaves])
  const trace = useRef<TraceSample[]>([])
  const capturing = useRef(true)
  const [heard, setHeard] = useState(0)
  const [results, setResults] = useState<ScaleNoteResult[] | null>(null)
  const history = useLiveQuery(() => getDatabase().scaleTakes.toArray(), [])
  const mic = useMicPitch((s) => {
    if (capturing.current) trace.current.push({ t: s.at / 1000, hz: s.hz })
  })

  const { start, setRange, stop: stopMic, status } = mic
  useEffect(() => {
    void start().then((ok) => {
      if (!ok) return
      const low = Math.min(...expected)
      const high = Math.max(...expected)
      setRange(hzFromCents(midiToHz(low, a4Hz), -150), hzFromCents(midiToHz(high, a4Hz), 150))
    })
  }, [start, setRange, expected, a4Hz])

  // Progress only (how many notes were recognised so far); deviations stay hidden until "Xong".
  useEffect(() => {
    if (results) return
    const id = window.setInterval(() => {
      const aligned = alignToScale(segmentNotes(trace.current), expected, a4Hz)
      setHeard(aligned.filter((r) => r.cents !== null).length)
    }, 400)
    return () => window.clearInterval(id)
  }, [results, expected, a4Hz])

  const finish = () => {
    if (results) return
    capturing.current = false
    const aligned = alignToScale(segmentNotes(trace.current), expected, a4Hz)
    const score = scoreScale(aligned)
    setResults(aligned)
    if (score.found > 0) {
      void recordScaleTake({
        key: keyId,
        octaves,
        notes: aligned,
        found: score.found,
        total: score.total,
        meanAbsCents: score.meanAbsCents,
      })
    }
  }

  const retry = () => {
    trace.current = []
    capturing.current = true
    setHeard(0)
    setResults(null)
  }

  const exit = () => {
    capturing.current = false
    stopMic()
    onExit()
  }

  useHotkeys({ Enter: () => (results ? retry() : finish()), r: retry })

  const name = (m: number) => formatNote(spellInKey(keyId, m) ?? spellMidi(m), { naming })
  const score = results ? scoreScale(results) : null
  const heatmap = fingerHeatmap((history ?? []).flatMap((t) => t.notes))
  const message = MIC_STATUS_MESSAGES[status]

  return (
    <>
      <Surface className="p-6 sm:p-8">
        <p className="text-center text-lg">
          {results
            ? score!.found === 0
              ? 'Chưa nhận ra nốt nào. Kéo chậm, mỗi nốt giữ khoảng nửa giây, rồi thử lại.'
              : `Nhận ra ${score!.found}/${score!.total} nốt, lệch trung bình ${formatCents(score!.meanAbsCents!)} cent.`
            : 'Kéo gam đi lên rồi đi xuống, mỗi nốt giữ khoảng nửa giây. Xong thì bấm Xong.'}
        </p>
        {!results && (
          <p className="mt-1 text-center text-sm text-fg-dim" aria-live="polite">
            {status === 'listening'
              ? `Đã nhận ra ${heard}/${expected.length} nốt`
              : 'Đang mở micro…'}
          </p>
        )}
        <ol className="mt-5 flex flex-wrap justify-center gap-1.5" aria-label="Các nốt của gam">
          {expected.map((m, i) => {
            const r = results?.[i]
            const done = !results && i < heard
            return (
              <li
                key={i}
                className="min-w-12 rounded-[10px] border border-line px-2 py-1.5 text-center"
                style={
                  r && r.cents !== null
                    ? {
                        borderColor: TUNER_ZONE_COLORS[tunerZone(r.cents)],
                        background: 'var(--c-sunken)',
                      }
                    : done
                      ? { background: 'var(--c-raised)' }
                      : undefined
                }
              >
                <span className="block text-sm font-medium">{name(m)}</span>
                {r && (
                  <span
                    className="display-number block text-xs"
                    style={
                      r.cents !== null
                        ? { color: TUNER_ZONE_COLORS[tunerZone(r.cents)] }
                        : undefined
                    }
                  >
                    {r.cents === null ? '?' : signed(r.cents)}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {results ? (
            <button key="retry" type="button" className="btn btn--primary" onClick={retry}>
              <RotateCcw aria-hidden="true" className="size-4" /> Kéo lại
            </button>
          ) : (
            <button key="finish" type="button" className="btn btn--primary" onClick={finish}>
              <Check aria-hidden="true" className="size-4" /> Xong
            </button>
          )}
        </div>
        <p className="mt-4 text-sm text-fg-faint">
          Enter: xong hoặc kéo lại. Ô viền xanh trong ±5 cent, vàng trong ±15, đỏ lệch hơn; dấu ? là
          nốt app không nhận ra.
        </p>
        {mic.notice && <p className="mt-3 text-sm text-caution">{mic.notice}</p>}
        {message && <p className="mt-3 text-sm text-sharp">{message}</p>}
      </Surface>

      {heatmap.length > 0 && (
        <Surface variant="card" className="mt-4 p-5">
          <h2 className="mb-3 font-semibold">Nốt hay phô, tất cả các lượt gam</h2>
          <FingerHeatmap cells={heatmap} />
        </Surface>
      )}

      <button type="button" className="btn btn--quiet mt-4" onClick={exit}>
        Kết thúc buổi
      </button>
    </>
  )
}
