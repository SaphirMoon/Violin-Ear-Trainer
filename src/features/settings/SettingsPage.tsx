import { ShieldAlert, ShieldCheck } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { useSettings } from '../../app/settingsStore'
import { outputLatencyMs } from '../../audio/context'
import { isStoragePersisted, requestPersistentStorage } from '../../db/persistence'
import type { ThemePreference } from '../../db/schema'
import { formatNote, type NoteNaming } from '../../theory/notes'
import { A4_MAX_HZ, A4_MIN_HZ } from '../../theory/pitch'
import { Surface } from '../../ui/Surface'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { BackupSection, InstallGuide } from './BackupSection'
import { MicSection } from './MicSection'

function Setting({
  title,
  description,
  children,
}: {
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  return (
    <Surface
      variant="card"
      className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8"
    >
      <div className="max-w-[46ch]">
        <h2 className="font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm leading-relaxed text-fg-dim">{description}</p>}
      </div>
      <div>{children}</div>
    </Surface>
  )
}

function RangeWithValue({
  label,
  min,
  max,
  value,
  unit,
  format = String,
  onChange,
}: {
  label: string
  min: number
  max: number
  value: number
  unit: string
  format?: (v: number) => string
  onChange: (v: number) => void
}) {
  const id = useId()
  return (
    <div className="w-full sm:w-64">
      <label htmlFor={id} className="flex items-baseline gap-1.5">
        <span className="display-number text-3xl font-semibold">{format(value)}</span>
        <span className="text-sm text-fg-dim">{unit}</span>
        <span className="sr-only">{label}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-brand"
      />
    </div>
  )
}

function StorageStatus() {
  const [persisted, setPersisted] = useState<boolean | null | undefined>(undefined)
  useEffect(() => {
    void isStoragePersisted().then(setPersisted)
  }, [])

  if (persisted === undefined) return null
  if (persisted === null) {
    return <p className="text-sm text-fg-dim">Trình duyệt này không hỗ trợ.</p>
  }
  return persisted ? (
    <p className="flex items-center gap-2 font-medium text-in-tune">
      <ShieldCheck aria-hidden="true" className="size-5" /> Đã bảo vệ
    </p>
  ) : (
    <div className="flex flex-col items-start gap-3">
      <p className="flex items-center gap-2 font-medium text-caution">
        <ShieldAlert aria-hidden="true" className="size-5" /> Chưa bảo vệ
      </p>
      <button
        type="button"
        className="btn btn--quiet"
        onClick={async () => setPersisted(await requestPersistentStorage())}
      >
        Yêu cầu bảo vệ
      </button>
    </div>
  )
}

export function SettingsPage() {
  const { settings, update, record } = useSettings()
  const [reportedLatency] = useState(() => outputLatencyMs())

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Cài đặt"
        summary="Thay đổi được lưu ngay trên máy này, không gửi đi đâu."
      />

      <div className="grid gap-3">
        <Setting title="Giao diện" description="Tối hoặc sáng; theo hệ thống thì đổi cùng máy.">
          <Segmented<ThemePreference>
            label="Chế độ màu"
            options={[
              { value: 'system', label: 'Theo hệ thống' },
              { value: 'dark', label: 'Tối' },
              { value: 'light', label: 'Sáng' },
            ]}
            value={settings.theme ?? 'system'}
            // A display preference per device: not a settings edit, so a backup import can
            // still restore A4, note names and tolerance after the theme was picked.
            onChange={(theme) => void record({ theme })}
          />
        </Setting>
        <Setting
          title="Cao độ chuẩn A4"
          description="Chỉnh theo cách thầy cô hoặc dàn nhạc của bạn lên dây. Mọi bài tập, âm nền và tuner đều theo con số này."
        >
          <RangeWithValue
            label="A4 tính bằng Hz"
            min={A4_MIN_HZ}
            max={A4_MAX_HZ}
            value={settings.a4Hz}
            unit="Hz"
            onChange={(a4Hz) => void update({ a4Hz })}
          />
          <div className="mt-3 flex gap-2">
            {[440, 442].map((hz) => (
              <button
                key={hz}
                type="button"
                className="btn btn--quiet min-h-10 px-3 text-sm"
                aria-pressed={settings.a4Hz === hz}
                onClick={() => void update({ a4Hz: hz })}
              >
                {hz} Hz
              </button>
            ))}
          </div>
        </Setting>

        <Setting
          title="Hệ thống âm"
          description="Bình quân 12 cung đều cho tuner và các bài không có âm nền. Bài có âm nền luôn chấm theo tỉ lệ thuần (đồng âm, quãng 8, quãng 5), để đúng nghĩa là không còn tiếng phách."
        >
          <p className="font-medium">Bình quân</p>
        </Setting>

        <Setting title="Tên nốt" description="Cách gọi tên nốt trong các bài tập và tuner.">
          <Segmented<NoteNaming>
            label="Kiểu tên nốt"
            options={[
              { value: 'letter', label: 'C D E' },
              { value: 'solfege', label: 'Đô Rê Mi' },
            ]}
            value={settings.noteNaming}
            onChange={(noteNaming) => void update({ noteNaming })}
          />
          <p className="mt-2 text-sm text-fg-dim">
            Ví dụ:{' '}
            {formatNote({ letter: 'F', accidental: 1, octave: 4 }, { naming: settings.noteNaming })}
          </p>
        </Setting>

        <Setting
          title="Ngưỡng đúng khi tự nghe"
          description="Ở tầng 4, nốt bạn kéo lệch trong khoảng này được tính là đúng."
        >
          <RangeWithValue
            label="Ngưỡng đúng tính bằng cent"
            min={3}
            max={25}
            value={settings.inTuneToleranceCents}
            unit="cent"
            format={(v) => `±${v}`}
            onChange={(inTuneToleranceCents) => void update({ inTuneToleranceCents })}
          />
        </Setting>

        <Setting
          title="Độ trễ tai nghe"
          description={
            <>
              Tai nghe Bluetooth phát chậm hơn thực tế, làm thời gian phản ứng bị cộng thêm. Nhập độ
              trễ để app trừ đi.
              {reportedLatency ? ` Trình duyệt báo khoảng ${reportedLatency} ms.` : ''} Nên dùng tai
              nghe có dây cho tầng 1 đến 3.
            </>
          }
        >
          <RangeWithValue
            label="Độ trễ tính bằng mili giây"
            min={0}
            max={400}
            value={settings.outputLatencyMs}
            unit="ms"
            onChange={(outputLatencyMs) => void update({ outputLatencyMs })}
          />
        </Setting>

        <MicSection />

        <Setting
          title="Lưu trữ trên máy"
          description="Khi được bảo vệ, trình duyệt sẽ không tự xoá dữ liệu tập của bạn lúc ổ đầy."
        >
          <StorageStatus />
        </Setting>
        <BackupSection />
        <InstallGuide />
        <Surface variant="card" className="p-5">
          <h2 className="font-semibold">Nguồn âm violin</h2>
          <p className="mt-1 max-w-[60ch] text-sm leading-relaxed text-fg-dim">
            Âm sắc Violin dùng bản thu thật của University of Iowa Electronic Music Studios (Musical
            Instrument Samples, violin kéo cung). Mỗi nốt đã được chỉnh về đúng cao độ bình quân và
            bỏ độ rung, nên lệch bao nhiêu cent là đúng bấy nhiêu. Khi bản thu chưa tải xong, app
            tạm dùng âm violin tổng hợp.
          </p>
        </Surface>
      </div>
    </section>
  )
}
