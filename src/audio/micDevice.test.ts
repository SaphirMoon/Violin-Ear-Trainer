import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getMicChoice,
  microphonesOf,
  noteOpenedMic,
  resolveMic,
  setMicChoice,
  subscribeMicChoice,
} from './micDevice'

const device = (kind: MediaDeviceKind, deviceId: string, label = '') =>
  ({ kind, deviceId, label, groupId: 'g' }) as MediaDeviceInfo

describe('microphonesOf (FR-ST-07)', () => {
  it('keeps real inputs and drops the browser aliases and outputs', () => {
    const list = microphonesOf([
      device('audioinput', 'default', 'Mặc định - USB Mic'),
      device('audioinput', 'communications', 'Liên lạc - Headset'),
      device('audioinput', 'usb', 'USB Mic'),
      device('audioinput', 'built-in', 'Micro máy tính'),
      device('audiooutput', 'speakers', 'Loa'),
      device('videoinput', 'cam', 'Camera'),
    ])
    expect(list).toEqual([
      { id: 'usb', label: 'USB Mic' },
      { id: 'built-in', label: 'Micro máy tính' },
    ])
  })

  it('drops the placeholder entry listed before permission (empty id)', () => {
    expect(microphonesOf([device('audioinput', '')])).toEqual([])
  })
})

describe('resolveMic', () => {
  const devices = [
    { id: 'a', label: 'USB Mic' },
    { id: 'b', label: 'Micro máy tính' },
  ]

  it('is null for the system default', () => {
    expect(resolveMic(null, devices)).toBeNull()
  })

  it('finds the mic by id, or by name when the browser gave it a new id', () => {
    expect(resolveMic({ id: 'b', label: 'old name' }, devices)).toEqual(devices[1])
    expect(resolveMic({ id: 'gone', label: 'USB Mic' }, devices)).toEqual(devices[0])
  })

  it('is null when the mic is unplugged', () => {
    expect(resolveMic({ id: 'gone', label: 'Headset' }, devices)).toBeNull()
    expect(resolveMic({ id: 'gone', label: '' }, devices)).toBeNull()
    // Before permission the names are empty: an unnamed choice must not match an unnamed device.
    expect(resolveMic({ id: 'gone', label: '' }, [{ id: 'x', label: '' }])).toBeNull()
  })
})

describe('saved choice', () => {
  afterEach(() => {
    setMicChoice(null)
    vi.unstubAllGlobals()
  })

  function stubStorage() {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    })
    return store
  }

  it('is stored on this device and announced to subscribers', () => {
    const store = stubStorage()
    const seen: unknown[] = []
    const unsubscribe = subscribeMicChoice(() => seen.push(getMicChoice()))
    setMicChoice({ id: 'usb', label: 'USB Mic' })
    expect(JSON.parse(store.get('vet-mic')!)).toEqual({ id: 'usb', label: 'USB Mic' })
    setMicChoice(null)
    expect(store.has('vet-mic')).toBe(false)
    unsubscribe()
    setMicChoice({ id: 'x', label: 'X' })
    expect(seen).toEqual([{ id: 'usb', label: 'USB Mic' }, null])
  })

  it('follows a new id for the same mic, but not a fallback to the default', () => {
    stubStorage()
    setMicChoice({ id: 'old', label: 'USB Mic' })
    noteOpenedMic({ deviceId: 'default-mic', label: 'Micro máy tính', fallback: true })
    expect(getMicChoice()).toEqual({ id: 'old', label: 'USB Mic' })
    noteOpenedMic({ deviceId: 'new', label: 'USB Mic', fallback: false })
    expect(getMicChoice()).toEqual({ id: 'new', label: 'USB Mic' })
    // A choice made before the names were known learns the name.
    setMicChoice({ id: 'new', label: '' })
    noteOpenedMic({ deviceId: 'new', label: 'USB Mic', fallback: false })
    expect(getMicChoice()).toEqual({ id: 'new', label: 'USB Mic' })
  })

  it('leaves the default alone', () => {
    stubStorage()
    noteOpenedMic({ deviceId: 'any', label: 'Any', fallback: false })
    expect(getMicChoice()).toBeNull()
  })
})
