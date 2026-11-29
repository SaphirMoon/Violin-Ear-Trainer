import { create } from 'zustand'
import { getDatabase } from '../db/db'
import { requestPersistentStorage } from '../db/persistence'
import { getSettings, newRecord, saveSettings } from '../db/repo'
import { DEFAULT_SETTINGS, type SettingsRecord } from '../db/schema'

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
  settings: newRecord<SettingsRecord>({ id: 'settings', ...DEFAULT_SETTINGS }),
  loaded: false,
  load: async () => {
    const settings = await getSettings(getDatabase())
    set({ settings, loaded: true })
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
