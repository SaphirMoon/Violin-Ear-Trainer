/**
 * Which microphone to record from (FR-ST-07). Device ids only mean something in this browser on
 * this device, so the choice lives in localStorage, not in the settings table or the backup.
 * The label is kept too: when a browser hands out a new id for the same mic, the label still
 * finds it.
 */
export interface MicChoice {
  id: string
  label: string
}

export interface MicDevice {
  id: string
  /** Empty until the page has been allowed to use the microphone. */
  label: string
}

const STORAGE_KEY = 'vet-mic'
const listeners = new Set<() => void>()
let cached: MicChoice | null | undefined

function read(): MicChoice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<MicChoice>
    return typeof v.id === 'string' && typeof v.label === 'string'
      ? { id: v.id, label: v.label }
      : null
  } catch {
    return null
  }
}

/** The microphone picked on this device, or null for the system default. */
export function getMicChoice(): MicChoice | null {
  if (cached === undefined) cached = read()
  return cached
}

export function setMicChoice(choice: MicChoice | null): void {
  cached = choice
  try {
    if (choice) localStorage.setItem(STORAGE_KEY, JSON.stringify(choice))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: the choice holds for this visit.
  }
  listeners.forEach((l) => l())
}

/** For useSyncExternalStore. */
export function subscribeMicChoice(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Chromium lists aliases of real devices under these ids; "default" is our own first option. */
const ALIAS_IDS = new Set(['default', 'communications', ''])

/** Real microphones, without the browser's alias entries. */
export function microphonesOf(devices: readonly MediaDeviceInfo[]): MicDevice[] {
  return devices
    .filter((d) => d.kind === 'audioinput' && !ALIAS_IDS.has(d.deviceId))
    .map((d) => ({ id: d.deviceId, label: d.label }))
}

export async function listMicrophones(): Promise<MicDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  try {
    return microphonesOf(await navigator.mediaDevices.enumerateDevices())
  } catch {
    return []
  }
}

/**
 * The device to open for a saved choice: same id, else same label (a new id for the same mic),
 * else null (it is unplugged, or the list is not known yet).
 */
export function resolveMic(
  choice: MicChoice | null,
  devices: readonly MicDevice[],
): MicDevice | null {
  if (!choice) return null
  const byId = devices.find((d) => d.id === choice.id)
  if (byId) return byId
  if (!choice.label) return null
  return devices.find((d) => d.label === choice.label) ?? null
}

/** The device id to ask for when opening the microphone; undefined for the system default. */
export async function micToOpen(): Promise<string | undefined> {
  const choice = getMicChoice()
  if (!choice) return undefined
  return resolveMic(choice, await listMicrophones())?.id ?? choice.id
}

/**
 * After opening: the saved choice follows the id the browser now uses for the same mic. A
 * fallback to the default leaves it alone, so the mic is used again once it is plugged back in.
 */
export function noteOpenedMic(opened: { deviceId: string; label: string; fallback: boolean }) {
  const choice = getMicChoice()
  if (!choice || opened.fallback || !opened.deviceId) return
  const label = opened.label || choice.label
  if (opened.deviceId !== choice.id || label !== choice.label) {
    setMicChoice({ id: opened.deviceId, label })
  }
}
