import { useMemo, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { hrefFor, routeInfo } from '../../app/routes'
import type { ScalePrefs } from '../../db/schema'
import { evenEvents, finalNoteBeats } from '../../theory/notation'
import { formatNote } from '../../theory/notes'
import {
  SCALE_CATALOGUE,
  TONICS,
  TONIC_ORDER,
  getRun,
  isScalePatternId,
  isTonicId,
  runTitle,
  type ScalePatternId,
  type TonicId,
} from '../../theory/scales'
import { buildTimeline, clampTempo } from '../../training/rhythm'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { Surface } from '../../ui/Surface'
import { AlongChoice } from './AlongChoice'
import { PatternPicker } from './PatternPicker'
import { RunPractice, type Accompaniment, type PracticeRun } from './RunPractice'
import { TempoControl } from './TempoControl'
import { DEFAULT_SCALE_PREFS } from './prefs'

/** "Chạy gam": two-octave scales and arpeggios with sheet music (FR-SC-01…11). */
export function ScalesPage() {
  const info = routeInfo('scales')
  const { noteNaming, scalePrefs } = useSettings((s) => s.settings)
  const record = useSettings((s) => s.record)
  const prefs = { ...DEFAULT_SCALE_PREFS, ...scalePrefs }
  const tonic: TonicId = isTonicId(prefs.tonic) ? prefs.tonic : 'G'
  const pattern: ScalePatternId = isScalePatternId(prefs.pattern) ? prefs.pattern : 'major'
  const notesPerBeat = prefs.notesPerBeat === 2 ? 2 : 1
  const bpm = clampTempo(prefs.bpm, notesPerBeat)
  const accompaniment: Accompaniment = prefs.along === 'click' ? 'click' : 'full'
  const setPrefs = (patch: Partial<ScalePrefs>) =>
    void record({ scalePrefs: { ...prefs, ...patch } })
  const [busy, setBusy] = useState(false)

  const tonicName = (t: TonicId) =>
    formatNote(TONICS[t].start, { naming: noteNaming, withOctave: false })
  const title = runTitle(pattern, tonicName(tonic))
  const practice = useMemo<PracticeRun>(() => {
    const run = getRun(tonic, pattern)
    return {
      tonic,
      pattern,
      title,
      notes: run.notes,
      events: evenEvents(run.notes, run.meter, notesPerBeat),
      meter: run.meter,
      keySignature: run.keySignature,
      timeline: buildTimeline(run.notes.length, {
        bpm,
        notesPerBeat,
        meter: run.meter,
        finalBeats: finalNoteBeats(run.notes.length, run.meter, notesPerBeat),
      }),
    }
  }, [tonic, pattern, title, bpm, notesPerBeat])

  return (
    <>
      <PageHeader heading={info.heading} summary={info.summary} />

      <Surface className="grid gap-5 p-5 sm:p-6">
        <div className="grid gap-2">
          <Segmented
            label="Giọng"
            options={TONIC_ORDER.map((t) => ({ value: t, label: tonicName(t), disabled: busy }))}
            value={tonic}
            onChange={(t) => setPrefs({ tonic: t })}
          />
          {TONICS[tonic].shifts && (
            <p className="text-xs text-muted-foreground" data-testid="shift-note">
              Quãng 8 trên lên tới{' '}
              {formatNote(
                { ...TONICS[tonic].start, octave: TONICS[tonic].start.octave + 2 },
                {
                  naming: noteNaming,
                },
              )}
              , quá thế 1: đổi lên thế 3 trên dây Mi (hoặc dây La) cho đoạn cao nhất.
            </p>
          )}
        </div>
        <PatternPicker
          entries={SCALE_CATALOGUE[tonic]}
          value={pattern}
          disabled={busy}
          onChange={(p) => setPrefs({ pattern: p })}
        />
        <TempoControl
          bpm={bpm}
          notesPerBeat={notesPerBeat}
          click={prefs.click}
          disabled={busy}
          onChange={(patch) => setPrefs(patch)}
        />
        <AlongChoice
          value={accompaniment}
          disabled={busy}
          onChange={(v) => setPrefs({ along: v })}
        />
        <p className="text-sm text-muted-foreground">
          Muốn tập một bài khác, như bài trong sách tập?{' '}
          <a className="font-medium text-foreground underline" href={hrefFor('pieces')}>
            Nhập bài ở Bài riêng
          </a>
          .
        </p>
      </Surface>

      <RunPractice
        run={practice}
        bpm={bpm}
        notesPerBeat={notesPerBeat}
        click={prefs.click}
        accompaniment={accompaniment}
        onBusyChange={setBusy}
      />
    </>
  )
}
