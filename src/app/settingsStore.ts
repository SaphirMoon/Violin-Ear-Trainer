import { create } from 'zustand'
import { getDatabase } from '../db/db'
import { requestPersistentStorage } from '../db/persistence'
import { getSettings, newRecord, saveSettings } from '../db/repo'
import { DEFAULT_SETTINGS, type SettingsRecord } from '../db/schema'
import { cachedThemePreference, storedThemePreference } from '../ui/theme'

type SettingsPatch = Partial<
  Omit<SettingsRecord, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion'>
>

interface SettingsState {
  settings: SettingsRecord
  loaded: boolean
  load: () => Promise<void>
  /** A change made by the user. */
  update: (patch: SettingsPatch) => Promise<void>
  /** App bookkeeping (persist request, last backup) that should not count as a user edit. */
  record: (patch: SettingsPatch) => Promise<void>
}

/** Writes run one at a time and always store the latest in-memory settings. */
let writeQueue: Promise<unknown> = Promise.resolve()

/** App-wide settings (FR-ST-01), mirrored from IndexedDB. */
export const useSettings = create<SettingsState>((set, get) => ({
  // Start from this device's last theme, so nothing repaints or overwrites it before loading.
  settings: newRecord<SettingsRecord>({
    id: 'settings',
    ...DEFAULT_SETTINGS,
    theme: cachedThemePreference(),
  }),
  loaded: false,
  load: async () => {
    const settings = await getSettings(getDatabase())
    set({ settings, loaded: true })
    // The theme is a per-device preference written to localStorage synchronously on every
    // change, so it wins over a database write that a quick reload may have cut short.
    const stored = storedThemePreference()
    if (stored && stored !== settings.theme) await get().record({ theme: stored })
    // FR-ST-02: ask once, on first open, for storage the browser will not evict.
    if (!settings.persistRequestedAt) {
      void requestPersistentStorage()
      await get().record({ persistRequestedAt: Date.now() })
    }
  },
  update: (patch) => get().record({ ...patch, editedAt: Date.now() }),
  record: (patch) => {
    set({ settings: { ...get().settings, ...patch, updatedAt: Date.now() } })
    writeQueue = writeQueue.then(() => saveSettings(getDatabase(), get().settings))
    return writeQueue.then(() => undefined)
  },
}))
