import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useCallback, useEffect, useId, useState, useSyncExternalStore } from 'react'
import { openMicStream } from '../../audio/mic'
import {
  getMicChoice,
  listMicrophones,
  resolveMic,
  setMicChoice,
  subscribeMicChoice,
  type MicDevice,
} from '../../audio/micDevice'

export function useMicChoice() {
  return useSyncExternalStore(subscribeMicChoice, getMicChoice)
}

const DEFAULT_VALUE = ''

/**
 * Picks the microphone to record from (FR-ST-07). Browsers only name the microphones after the
 * page was allowed to use one, so until then a button asks for that permission.
 */
export function MicPicker({
  label = 'Micro thu âm',
  onChange,
  className,
  refreshKey,
}: {
  label?: string
  /** Re-reads the device list when it changes, e.g. the mic status: names appear once it opens. */
  refreshKey?: unknown
  /** After a new pick, e.g. to reopen a microphone that is listening. */
  onChange?: () => void
  className?: string
}) {
  const id = useId()
  const choice = useMicChoice()
  const [devices, setDevices] = useState<MicDevice[] | null>(null)
  const [asking, setAsking] = useState(false)
  const [denied, setDenied] = useState(false)

  const refresh = useCallback(async () => setDevices(await listMicrophones()), [])
  useEffect(() => {
    void refresh()
    const media = navigator.mediaDevices
    if (!media?.addEventListener) return
    const onDeviceChange = () => void refresh()
    media.addEventListener('devicechange', onDeviceChange)
    return () => media.removeEventListener('devicechange', onDeviceChange)
  }, [refresh])
  useEffect(() => {
    if (refreshKey !== undefined) void refresh()
  }, [refreshKey, refresh])

  /** Opens the microphone for a moment so the browser names every device. */
  const allow = async () => {
    setAsking(true)
    setDenied(false)
    try {
      const { stream } = await openMicStream()
      // Firefox may only name devices while a capture is running: list before stopping.
      setDevices(await listMicrophones())
      stream.getTracks().forEach((t) => t.stop())
    } catch {
      setDenied(true)
    } finally {
      setAsking(false)
    }
  }

  if (devices === null) return null
  const unnamed = devices.length === 0 || devices.some((d) => !d.label)
  const current = resolveMic(choice, devices)
  const value = current?.id ?? choice?.id ?? DEFAULT_VALUE

  const pick = (next: string) => {
    if (next === DEFAULT_VALUE) setMicChoice(null)
    else {
      const device = devices.find((d) => d.id === next)
      setMicChoice({ id: next, label: device?.label ?? '' })
    }
    onChange?.()
  }

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      <NativeSelect
        id={id}
        className="w-full max-w-72 [&_select]:h-10"
        value={value}
        onChange={(e) => pick(e.target.value)}
        data-testid="mic-picker"
      >
        <NativeSelectOption value={DEFAULT_VALUE}>Mặc định của máy</NativeSelectOption>
        {devices.map((d, i) => (
          <NativeSelectOption key={d.id} value={d.id}>
            {d.label || `Micro ${i + 1}`}
          </NativeSelectOption>
        ))}
        {choice && !current && (
          <NativeSelectOption value={choice.id}>
            {choice.label || 'Micro đã chọn'}
            {/* Without names (Firefox hides them until a mic opens) it may well be there. */}
            {unnamed ? '' : ' (không thấy)'}
          </NativeSelectOption>
        )}
      </NativeSelect>
      {unnamed && (
        <div className="mt-2 flex flex-col items-start gap-2">
          <p className="text-sm text-fg-dim">
            Trình duyệt chỉ cho biết tên micro sau khi bạn cho phép trang dùng micro.
          </p>
          <button
            type="button"
            className="btn btn--quiet min-h-10 px-3 text-sm"
            onClick={() => void allow()}
            disabled={asking}
          >
            Cho phép micro để xem tên
          </button>
          {denied && (
            <p className="text-sm text-sharp">
              Trình duyệt đang chặn micro. Mở quyền micro cho trang này rồi thử lại.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
