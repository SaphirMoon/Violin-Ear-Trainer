import { NativeSelect } from '@/components/ui/native-select'
import { Mic, MicOff } from 'lucide-react'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import { formatNote, hzToNearestNote, spellMidi } from '../../theory/notes'
import { INTERVALS } from '../../theory/intervals'
import { nearestJust } from '../../theory/justTuning'
import { midiToHz } from '../../theory/pitch'
import { Segmented } from '../../ui/Segmented'
import { TUNER_ZONE_COLORS, tunerZone } from '../../training/judgement'
import { Surface } from '../../ui/Surface'
import { PageHeader } from '../../ui/PageHeader'
import { useDrone } from '../shared/useDrone'
import { MicPicker } from '../shared/MicPicker'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'
import { CentsGauge } from './CentsGauge'
import { TunerHistory, type HistoryPoint } from './TunerHistory'

/** Drone choices: off, or any note from G3 to E5. */
const DRONE_NOTES = Array.from({ length: 22 }, (_, i) => 55 + i)

function signed(cents: number) {
  const r = Math.round(cents)
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0'
}

/**
 * Free tuner with an optional drone (FR-PL-04). Cents are equal-tempered by default (project
 * decision); with a drone the player can switch to pure intervals over the drone (FR-AU-04).
 */
export function TunerPage() {
  const { a4Hz, noteNaming } = useSettings((s) => s.settings)
  const history = useRef<HistoryPoint[]>([])
  const drone = useDrone(-10)
  const [droneMidi, setDroneMidi] = useState<number | null>(null)
  const [centsMode, setCentsMode] = useState<'equal' | 'just'>('equal')
  const justDroneHz = centsMode === 'just' && droneMidi !== null ? midiToHz(droneMidi, a4Hz) : null

  /** Deviation shown by the needle: equal temperament, or the nearest pure interval over the drone. */
  const measure = useCallback(
    (hz: number) => (justDroneHz ? nearestJust(hz, justDroneHz) : null),
    [justDroneHz],
  )
  const measureRef = useRef(measure)
  useLayoutEffect(() => {
    measureRef.current = measure
  })
  const mic = useMicPitch((sample) => {
    const just = sample.hz === null ? null : measureRef.current(sample.hz)
    history.current.push({
      at: sample.at,
      cents: sample.hz === null ? null : just ? just.cents : hzToNearestNote(sample.hz, a4Hz).cents,
    })
  })

  const nearest = mic.latest?.hz ? hzToNearestNote(mic.latest.hz, a4Hz) : null
  const just = mic.latest?.hz ? measure(mic.latest.hz) : null
  const reading = nearest ? { note: nearest.note, cents: just ? just.cents : nearest.cents } : null
  const listening = mic.status === 'listening'
  const message = MIC_STATUS_MESSAGES[mic.status]

  const changeDrone = (value: string) => {
    const midi = value === '' ? null : Number(value)
    setDroneMidi(midi)
    if (midi === null) drone.stop()
    else void drone.play([midiToHz(midi, a4Hz)], 'complex')
  }

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Tuner"
        summary="Kéo chậm từng nốt và nhìn kim. Xanh là trong ±5 cent, vàng trong ±15 cent, đỏ là lệch hơn."
      />

      <Surface className="p-6 sm:p-8">
        <div className="text-center" aria-live="polite">
          <p
            className="display-number text-[5rem] leading-none font-semibold"
            data-testid="tuner-note"
          >
            {reading ? formatNote(reading.note, { naming: noteNaming }) : '–'}
          </p>
          <p
            className="display-number mt-2 text-3xl font-semibold"
            style={{ color: reading ? TUNER_ZONE_COLORS[tunerZone(reading.cents)] : undefined }}
            data-testid="tuner-cents"
          >
            {reading
              ? `${signed(reading.cents)} cent`
              : listening
                ? 'Đang nghe…'
                : 'Micro đang tắt'}
          </p>
          <p className="mt-1 text-sm text-fg-dim tabular-nums">
            {mic.latest?.hz ? `${mic.latest.hz.toFixed(1)} Hz` : ' '}
            {just
              ? `, so với ${INTERVALS[just.interval].label.toLowerCase()} thuần trên âm nền`
              : ''}
          </p>
        </div>

        <div className="mt-4">
          <CentsGauge cents={reading ? reading.cents : null} />
        </div>
        <div className="mt-4">
          <TunerHistory points={history} />
        </div>

        <div className="mt-6 flex flex-wrap items-end gap-4">
          {listening ? (
            <button key="off" type="button" className="btn btn--quiet" onClick={mic.stop}>
              <MicOff aria-hidden="true" className="size-4" /> Tắt micro
            </button>
          ) : (
            <button
              key="on"
              type="button"
              className="btn btn--primary"
              onClick={() => void mic.start()}
              disabled={mic.status === 'starting'}
            >
              <Mic aria-hidden="true" className="size-4" /> Bật micro
            </button>
          )}
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Âm nền</span>
            <NativeSelect
              className="[&_select]:h-10"
              value={droneMidi ?? ''}
              onChange={(e) => changeDrone(e.target.value)}
            >
              <option value="">Tắt</option>
              {DRONE_NOTES.map((m) => (
                <option key={m} value={m}>
                  {formatNote(spellMidi(m), { naming: noteNaming })}
                </option>
              ))}
            </NativeSelect>
          </label>
          <MicPicker
            label="Micro"
            refreshKey={mic.status}
            onChange={() => {
              if (!listening) return
              mic.stop()
              void mic.start()
            }}
          />
        </div>
        {mic.notice && <p className="mt-4 text-sm text-caution">{mic.notice}</p>}
        {message && <p className="mt-4 text-sm text-sharp">{message}</p>}
        {droneMidi !== null && (
          <div className="mt-5 grid gap-3">
            <Segmented<'equal' | 'just'>
              label="Tính cent theo"
              options={[
                { value: 'equal', label: 'Bình quân (như piano)' },
                { value: 'just', label: 'Âm nền (thuần)' },
              ]}
              value={centsMode}
              onChange={(m) => {
                setCentsMode(m)
                history.current = []
              }}
            />
            <p className="text-sm text-fg-dim">
              {centsMode === 'just'
                ? 'Kim về 0 khi nốt hòa với âm nền theo quãng thuần, ví dụ quãng 3 trưởng thấp hơn piano khoảng 14 cent. '
                : ''}
              Nghe âm nền qua tai nghe một bên để loa không lọt vào micro.
            </p>
          </div>
        )}
      </Surface>
    </section>
  )
}
