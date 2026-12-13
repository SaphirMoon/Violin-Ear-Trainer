import type { VetDatabase } from './db'
import { SCHEMA_VERSION, type BaseRecord, type SettingsRecord } from './schema'

/** Tables included in a backup, in import order. */
export const BACKUP_TABLES = [
  'settings',
  'sessions',
  'trials',
  'assessments',
  'playTakes',
  'skillState',
  'scaleTakes',
  'scaleRuns',
  'pieces',
  'scores',
] as const

export type BackupTable = (typeof BACKUP_TABLES)[number]

export const BACKUP_APP_ID = 'violin-ear-trainer'

export interface BackupFile {
  app: typeof BACKUP_APP_ID
  schemaVersion: number
  exportedAt: string
  tables: Record<BackupTable, BaseRecord[]>
}

export type TableCounts = Record<BackupTable, number>

export class BackupError extends Error {}

/** Everything stored locally, as one JSON-serialisable object (FR-ST-04). */
export async function exportData(db: VetDatabase, now = new Date()): Promise<BackupFile> {
  const entries = await Promise.all(
    BACKUP_TABLES.map(async (t) => [t, await db.table<BaseRecord>(t).toArray()] as const),
  )
  return {
    app: BACKUP_APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    tables: Object.fromEntries(entries) as Record<BackupTable, BaseRecord[]>,
  }
}

/** Checks that parsed JSON is a backup this version can read. Throws BackupError otherwise. */
export function validateBackup(data: unknown): BackupFile {
  if (typeof data !== 'object' || data === null) throw new BackupError('not-an-object')
  const b = data as Partial<BackupFile>
  if (b.app !== BACKUP_APP_ID) throw new BackupError('wrong-app')
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError('newer-schema')
  }
  if (typeof b.tables !== 'object' || b.tables === null) throw new BackupError('no-tables')
  for (const t of BACKUP_TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t] ?? []
    if (!Array.isArray(rows)) throw new BackupError(`bad-table:${t}`)
    for (const r of rows) {
      if (typeof r !== 'object' || r === null || typeof (r as BaseRecord).id !== 'string') {
        throw new BackupError(`bad-record:${t}`)
      }
    }
  }
  const tables = Object.fromEntries(
    BACKUP_TABLES.map((t) => [
      t,
      ((b.tables as Record<string, BaseRecord[]>)[t] ?? []) as BaseRecord[],
    ]),
  ) as Record<BackupTable, BaseRecord[]>
  return { ...(b as BackupFile), tables }
}

/**
 * Merges a backup into the database by id (FR-ST-04): records whose id already exists are
 * skipped, never overwritten. Runs in one transaction.
 */
export async function importData(
  db: VetDatabase,
  backup: BackupFile,
): Promise<{ added: TableCounts; skipped: TableCounts }> {
  const added = Object.fromEntries(BACKUP_TABLES.map((t) => [t, 0])) as TableCounts
  const skipped = { ...added }
  await db.transaction(
    'rw',
    BACKUP_TABLES.map((t) => db.table(t)),
    async () => {
      for (const t of BACKUP_TABLES) {
        const table = db.table<BaseRecord, string>(t)
        const rows = backup.tables[t]
        if (rows.length === 0) continue
        const existing = await table.bulkGet(rows.map((r) => r.id))
        if (t === 'settings') {
          // Settings are a single record the app creates on first open. Restore the backup's
          // values unless the user has already changed settings on this device.
          const local = existing[0] as SettingsRecord | undefined
          const incoming = rows[0] as SettingsRecord
          if (local && local.editedAt === undefined) {
            await table.put({
              ...incoming,
              // The colour theme belongs to the device, not to the practice data.
              theme: local.theme,
              persistRequestedAt: local.persistRequestedAt,
              lastBackupAt:
                Math.max(local.lastBackupAt ?? 0, incoming.lastBackupAt ?? 0) || undefined,
            } as SettingsRecord)
            added.settings = 1
            continue
          }
        }
        const fresh = rows.filter((_, i) => existing[i] === undefined)
        if (fresh.length) await table.bulkAdd(fresh)
        added[t] = fresh.length
        skipped[t] = rows.length - fresh.length
      }
    },
  )
  return { added, skipped }
}

/** How many records each table holds now. */
export async function storedCounts(db: VetDatabase): Promise<TableCounts> {
  const counts = await Promise.all(BACKUP_TABLES.map((t) => db.table(t).count()))
  return Object.fromEntries(BACKUP_TABLES.map((t, i) => [t, counts[i]])) as TableCounts
}

export function totalCount(counts: TableCounts): number {
  return BACKUP_TABLES.reduce((sum, t) => sum + counts[t], 0)
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `violin-ear-trainer-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

const DAY_MS = 86_400_000

/**
 * FR-ST-04: remind every 7 days. With no backup yet, remind once the oldest practice data
 * is a week old.
 */
export function needsBackupReminder(
  lastBackupAt: number | undefined,
  oldestDataAt: number | undefined,
  now = Date.now(),
  days = 7,
): boolean {
  if (oldestDataAt === undefined) return false
  const since = lastBackupAt ?? oldestDataAt
  return now - since >= days * DAY_MS
}
