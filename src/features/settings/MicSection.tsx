import { Mic, MicOff } from 'lucide-react'
import { useSettings } from '../../app/settingsStore'
import { formatNote, hzToNearestNote } from '../../theory/notes'
import { Surface } from '../../ui/Surface'
import { MicPicker } from '../shared/MicPicker'
import { MIC_STATUS_MESSAGES, useMicPitch } from '../shared/useMicPitch'

/** Level bar range: −60 dBFS (silence in a quiet room) to 0 dBFS (clipping). */
const FLOOR_DB = -60

/**
 * Microphone choice with a short test (FR-ST-07): the level bar shows whether the picked mic
 * hears the violin, and the note shows it hears it clearly enough to find the pitch.
 */
export function MicSection() {
  const noteNaming = useSettings((s) => s.settings.noteNaming)
  const a4Hz = useSettings((s) => s.settings.a4Hz)
  const mic = useMicPitch()
  const listening = mic.status === 'listening'
  const message = MIC_STATUS_MESSAGES[mic.status]
  const db = Math.max(FLOOR_DB, Math.min(0, mic.latest?.rmsDb ?? FLOOR_DB))
  const level = 1 - db / FLOOR_DB
  const heard = mic.latest?.hz ? hzToNearestNote(mic.latest.hz, a4Hz) : null

  /** Reopens a running test on the newly picked mic. */
  const restart = () => {
    if (!listening) return
    mic.stop()
    void mic.start()
  }

  return (
    <Surface
      variant="card"
      className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-start sm:gap-8"
    >
      <div className="max-w-[46ch]">
        <h2 className="font-semibold">Micro thu âm</h2>
        <p className="mt-1 text-sm leading-relaxed text-fg-dim">
          Micro dùng cho tuner, tầng 4 và chạy gam. Chọn micro gần đàn nhất, rồi bấm thử và kéo vài
          nốt: thanh mức âm phải nhảy và app phải nhận ra nốt. Lựa chọn chỉ lưu trên trình duyệt
          này, không nằm trong file sao lưu.
        </p>
      </div>
      <div className="grid gap-3 sm:w-72">
        <MicPicker onChange={restart} refreshKey={mic.status} />
        {listening ? (
          <button key="off" type="button" className="btn btn--quiet w-fit" onClick={mic.stop}>
            <MicOff aria-hidden="true" className="size-4" /> Dừng thử
          </button>
        ) : (
          <button
            key="on"
            type="button"
            className="btn btn--quiet w-fit"
            onClick={() => void mic.start()}
            disabled={mic.status === 'starting'}
          >
            <Mic aria-hidden="true" className="size-4" /> Thử micro
          </button>
        )}
        {listening && (
          <div data-testid="mic-test">
            <p className="text-sm text-fg-dim">
              Đang nghe qua:{' '}
              <span className="text-fg">{mic.device?.label || 'micro mặc định'}</span>
            </p>
            <div
              role="meter"
              aria-label="Mức âm vào micro"
              aria-valuemin={FLOOR_DB}
              aria-valuemax={0}
              aria-valuenow={Math.round(db)}
              className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-75"
                style={{ width: `${level * 100}%` }}
              />
            </div>
            <p className="mt-2 text-sm" data-testid="mic-test-note">
              {heard
                ? `Nghe thấy ${formatNote(heard.note, { naming: noteNaming })}`
                : 'Chưa nghe thấy nốt nào'}
            </p>
          </div>
        )}
        {mic.notice && <p className="text-sm text-caution">{mic.notice}</p>}
        {message && <p className="text-sm text-sharp">{message}</p>}
      </div>
    </Surface>
  )
}
