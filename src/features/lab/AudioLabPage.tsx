import { useEffect, useRef, useState } from 'react'
import { getMasterBus, unlockAudio } from '../../audio/context'
import { Drone } from '../../audio/drone'
import { loadViolinSamples } from '../../audio/samples'
import { measureDrone, measureGlide, measureTone } from '../../audio/measure'
import { scheduleTones, tonePair, type ScheduledSound } from '../../audio/synth'
import { TIMBRES, TIMBRE_LABELS, type Timbre } from '../../audio/timbres'
import { formatNote, spellMidi } from '../../theory/notes'
import { hzFromCents, midiToHz } from '../../theory/pitch'
import { useSettings } from '../../app/settingsStore'
import { Surface } from '../../ui/Surface'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'

declare global {
  interface Window {
    /** Test hook used by e2e/audio.spec.ts. */
    __audioLab?: {
      measureTone: typeof measureTone
      measureDrone: typeof measureDrone
      measureGlide: typeof measureGlide
      loadViolinSamples: typeof loadViolinSamples
    }
  }
}

const NOTE_CHOICES = Array.from({ length: 34 }, (_, i) => 55 + i) // G3 … E6
const DRONES = [
  { value: 'G', label: 'G', midis: [55] },
  { value: 'D', label: 'D', midis: [62] },
  { value: 'A', label: 'A', midis: [69] },
  { value: 'E', label: 'E', midis: [76] },
  { value: 'GD', label: 'G + D', midis: [55, 62] },
] as const

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-fg-dim">{label}</span>
      {children}
    </label>
  )
}

const inputClass =
  'h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm accent-brand dark:bg-input/30'

/** Developer page for listening to every timbre, tone pair and drone (M3). */
export function AudioLabPage() {
  const [timbre, setTimbre] = useState<Timbre>('violin')
  const [midi, setMidi] = useState(69)
  const [deltaCents, setDeltaCents] = useState(20)
  const [droneKey, setDroneKey] = useState<(typeof DRONES)[number]['value']>('A')
  const [droneOn, setDroneOn] = useState(false)
  const { a4Hz, noteNaming } = useSettings((st) => st.settings)
  const sound = useRef<ScheduledSound | null>(null)
  const drone = useRef<Drone | null>(null)

  useEffect(() => {
    window.__audioLab = { measureTone, measureDrone, measureGlide, loadViolinSamples }
    return () => {
      delete window.__audioLab
      drone.current?.stop()
    }
  }, [])

  const hz = midiToHz(midi, a4Hz)

  const play = async (tones: Parameters<typeof scheduleTones>[2]) => {
    const ctx = await unlockAudio()
    sound.current?.cancel()
    sound.current = scheduleTones(ctx, getMasterBus(), tones)
  }

  const toggleDrone = async () => {
    const ctx = await unlockAudio()
    drone.current ??= new Drone(ctx, getMasterBus())
    if (droneOn) {
      drone.current.stop()
      setDroneOn(false)
    } else {
      const midis = DRONES.find((d) => d.value === droneKey)!.midis
      drone.current.play(
        midis.map((m) => midiToHz(m, a4Hz)),
        timbre,
      )
      setDroneOn(true)
    }
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Phòng thử âm"
        summary="Nghe thử các âm sắc, cặp âm và âm nền. Dùng để kiểm tra tai nghe trước khi tập."
      />

      <Surface className="grid gap-6 p-6 sm:p-8">
        <Segmented
          label="Âm sắc"
          options={TIMBRES.map((t) => ({ value: t, label: TIMBRE_LABELS[t] }))}
          value={timbre}
          onChange={setTimbre}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nốt">
            <select
              className={inputClass}
              value={midi}
              onChange={(e) => setMidi(Number(e.target.value))}
            >
              {NOTE_CHOICES.map((m) => (
                <option key={m} value={m}>
                  {formatNote(spellMidi(m), { naming: noteNaming })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Độ lệch của âm thứ hai: ${deltaCents} cent`}>
            <input
              type="range"
              min={1}
              max={100}
              value={deltaCents}
              onChange={(e) => setDeltaCents(Number(e.target.value))}
              className="mt-3 w-full accent-brand"
            />
          </Field>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => play([{ hz, duration: 1, timbre }])}
          >
            Phát nốt
          </button>
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => play(tonePair(hz, hzFromCents(hz, deltaCents), timbre))}
          >
            Cặp âm, âm sau cao hơn
          </button>
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => play(tonePair(hz, hzFromCents(hz, -deltaCents), timbre))}
          >
            Cặp âm, âm sau thấp hơn
          </button>
        </div>
      </Surface>

      <Surface variant="card" className="mt-4 grid gap-5 p-6">
        <Segmented
          label="Âm nền"
          options={DRONES.map((d) => ({ value: d.value, label: d.label }))}
          value={droneKey}
          onChange={(v) => {
            setDroneKey(v)
            if (droneOn) {
              drone.current?.stop()
              setDroneOn(false)
            }
          }}
        />
        <div>
          <button type="button" className="btn btn--quiet" onClick={toggleDrone}>
            {droneOn ? 'Tắt âm nền' : 'Bật âm nền'}
          </button>
        </div>
      </Surface>
    </section>
  )
}
