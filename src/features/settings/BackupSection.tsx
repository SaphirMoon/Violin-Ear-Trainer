import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSettings } from '../../app/settingsStore'
import {
  BackupError,
  backupFileName,
  exportData,
  importData,
  storedCounts,
  totalCount,
  validateBackup,
  type BackupTable,
  type TableCounts,
} from '../../db/backup'
import { getDatabase } from '../../db/db'
import { formatShortDate } from '../../ui/format'
import { Surface } from '../../ui/Surface'

type Status = { kind: 'ok' | 'error'; text: string; details?: string[] } | null

/** Practice tables in the words a user knows them by; settings and skill levels are omitted. */
const KIND_LABELS: [BackupTable, string][] = [
  ['trials', 'lượt trả lời'],
  ['assessments', 'lần đo ngưỡng'],
  ['playTakes', 'lần tự nghe'],
  ['scaleTakes', 'lần kéo gam'],
  ['scaleRuns', 'lượt chạy gam'],
  ['pieces', 'bài riêng'],
  ['scores', 'bản nhạc'],
  ['sessions', 'buổi tập'],
]

const num = (n: number) => n.toLocaleString('vi-VN')

/** "1.234 lượt trả lời, 5 lần đo ngưỡng", skipping zero counts. */
function describeCounts(counts: TableCounts): string {
  const parts = KIND_LABELS.filter(([t]) => counts[t] > 0).map(
    ([t, label]) => `${num(counts[t])} ${label}`,
  )
  return parts.length ? parts.join(', ') : 'chưa có dữ liệu tập'
}

/** Import result: what was added, what was already here, what happened to settings. */
function importReport(added: TableCounts, skipped: TableCounts): Status {
  const practiceAdded = totalCount(added) - added.settings - added.skillState
  const details = [
    practiceAdded > 0 ? `Thêm: ${describeCounts(added)}.` : 'Không có dữ liệu tập mới.',
  ]
  const practiceSkipped = totalCount(skipped) - skipped.settings - skipped.skillState
  if (practiceSkipped > 0) details.push(`Đã có sẵn nên bỏ qua: ${describeCounts(skipped)}.`)
  if (added.settings) details.push('Đã khôi phục cài đặt (A4, tên nốt, ngưỡng "Đúng"…).')
  else if (skipped.settings)
    details.push('Giữ cài đặt hiện tại vì bạn đã đổi cài đặt trên máy này.')
  if (added.skillState) details.push('Đã khôi phục mức độ khó của các bài.')
  return { kind: 'ok', text: 'Đã nhập xong.', details }
}

/** Hands the file to the OS share sheet on phones (Files, Drive…), otherwise downloads it. */
async function saveFile(file: File): Promise<void> {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  const touch = window.matchMedia?.('(pointer: coarse)').matches
  if (touch && nav.canShare?.({ files: [file] }) && nav.share) {
    await nav.share({ files: [file], title: file.name })
    return
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** FR-ST-04: export everything to one JSON file and merge it back by id. */
export function BackupSection() {
  const { settings, record } = useSettings()
  const [status, setStatus] = useState<Status>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const stored = useLiveQuery(() => storedCounts(getDatabase()), [])

  const onExport = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const backup = await exportData(getDatabase())
      const file = new File([JSON.stringify(backup)], backupFileName(), {
        type: 'application/json',
      })
      await saveFile(file)
      await record({ lastBackupAt: Date.now() })
      setStatus({ kind: 'ok', text: `Đã xuất ${file.name}.` })
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') {
        setStatus({ kind: 'error', text: 'Không xuất được dữ liệu. Thử lại.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const onImport = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setStatus(null)
    try {
      const backup = validateBackup(JSON.parse(await file.text()))
      const { added, skipped } = await importData(getDatabase(), backup)
      await useSettings.getState().load()
      setStatus(importReport(added, skipped))
    } catch (e) {
      setStatus({
        kind: 'error',
        text:
          e instanceof BackupError && e.message === 'newer-schema'
            ? 'File được tạo bởi phiên bản mới hơn của app. Hãy cập nhật app rồi nhập lại.'
            : 'File này không phải bản sao lưu của Violin Ear Trainer.',
      })
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <Surface variant="card" className="grid gap-4 p-5">
      <div className="max-w-[52ch]">
        <h2 className="font-semibold">Sao lưu dữ liệu</h2>
        <p className="mt-1 text-sm leading-relaxed text-fg-dim">
          Dữ liệu chỉ nằm trong trình duyệt này, ở đúng địa chỉ trang này, và không tự đồng bộ giữa
          điện thoại với máy tính. Xuất ra file JSON mỗi tuần. Muốn chuyển sang máy khác hay địa chỉ
          khác thì xuất ở đây rồi nhập ở bên kia. Khi nhập, bản ghi đã có được giữ nguyên, chỉ bản
          ghi mới được thêm vào, nên nhập nhiều lần cũng không bị trùng.
        </p>
        {stored && (
          <p className="mt-2 text-sm" data-testid="stored-summary">
            Trên máy này: {describeCounts(stored)}.
          </p>
        )}
        <p className="mt-1 text-sm text-fg-dim">
          {settings.lastBackupAt
            ? `Lần sao lưu gần nhất: ${formatShortDate(settings.lastBackupAt)}.`
            : 'Chưa sao lưu lần nào.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn--primary" onClick={onExport} disabled={busy}>
          <Download aria-hidden="true" className="size-4" /> Xuất dữ liệu
        </button>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => input.current?.click()}
          disabled={busy}
        >
          <Upload aria-hidden="true" className="size-4" /> Nhập dữ liệu
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Chọn file sao lưu"
          onChange={(e) => void onImport(e.target.files?.[0])}
        />
      </div>
      {status && (
        <div role="status" className="text-sm">
          <p className={status.kind === 'ok' ? 'font-medium text-in-tune' : 'text-sharp'}>
            {status.text}
          </p>
          {status.details && (
            <ul className="mt-1 grid gap-0.5 text-fg-dim">
              {status.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Surface>
  )
}

/** FR-ST-03: how to install the app; on iOS this also protects data from Safari's 7-day cleanup. */
export function InstallGuide() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  return (
    <Surface variant="card" className="p-5">
      <h2 className="font-semibold">Cài lên màn hình chính</h2>
      <div className="mt-2 grid gap-3 text-sm leading-relaxed text-fg-dim sm:grid-cols-2">
        <div className={ios ? 'text-fg' : ''}>
          <p className="font-medium text-fg">iPhone, iPad (Safari)</p>
          <p>
            Bấm nút Chia sẻ, chọn "Thêm vào MH chính". Safari có thể xoá dữ liệu của trang không mở
            trong khoảng 7 ngày; app đã thêm vào màn hình chính thì không bị xoá như vậy.
          </p>
        </div>
        <div>
          <p className="font-medium text-fg">Chrome, Edge</p>
          <p>
            Bấm biểu tượng cài đặt ở cuối thanh địa chỉ hoặc chọn "Cài đặt ứng dụng" trong menu.
          </p>
        </div>
      </div>
    </Surface>
  )
}
