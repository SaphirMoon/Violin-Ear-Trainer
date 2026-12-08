import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  BACKUP_TABLES,
  BackupError,
  backupFileName,
  exportData,
  importData,
  needsBackupReminder,
  storedCounts,
  totalCount,
  validateBackup,
} from './backup'
import { createDatabase, type VetDatabase } from './db'
import { addAssessment, addScaleRun, addTrial, saveSettings, saveSkillState } from './repo'
import { SCHEMA_VERSION } from './schema'

let db: VetDatabase
let n = 0

beforeEach(async () => {
  db = createDatabase(`backup-${++n}`)
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

async function seed(target: VetDatabase) {
  await saveSettings(target, { a4Hz: 442, editedAt: 1 })
  await addTrial(target, {
    module: 'discrim',
    exerciseType: 'higher-lower',
    referenceHz: 440,
    targetHz: 445,
    deviationCents: 19.6,
    correctAnswer: 'higher',
    userAnswer: 'higher',
    isCorrect: true,
    reactionMs: 700,
    staircaseLevel: 19.6,
  })
  await addAssessment(target, {
    timbre: 'sine',
    register: 'A4-E5',
    thresholdCents: 24,
    reversals: [30, 20],
    trialCount: 40,
  })
  await saveSkillState(target, 'discrim:higher-lower:sine', { currentDeltaCents: 22 })
}

describe('export / import round trip (FR-ST-04)', () => {
  it('exports every table with app id and schema version', async () => {
    await seed(db)
    const backup = await exportData(db, new Date('2026-11-29T10:00:00Z'))
    expect(backup.app).toBe('violin-ear-trainer')
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION)
    expect(backup.exportedAt).toBe('2026-11-29T10:00:00.000Z')
    expect(Object.keys(backup.tables)).toEqual([...BACKUP_TABLES])
    expect(backup.tables.trials).toHaveLength(1)
  })

  it('restores the same data after the database is wiped', async () => {
    await seed(db)
    const backup = validateBackup(JSON.parse(JSON.stringify(await exportData(db))))
    const other = createDatabase(`backup-restore-${n}`)
    await other.open()
    const { added, skipped } = await importData(other, backup)
    expect(totalCount(added)).toBe(4)
    expect(totalCount(skipped)).toBe(0)
    const again = await exportData(other)
    for (const t of BACKUP_TABLES) expect(again.tables[t]).toEqual(backup.tables[t])
    await other.delete()
  })

  it('importing twice adds nothing and never overwrites', async () => {
    await seed(db)
    const backup = await exportData(db)
    await saveSettings(db, { a4Hz: 440, editedAt: 2 }) // user change after the backup
    const result = await importData(db, backup)
    expect(totalCount(result.added)).toBe(0)
    expect(totalCount(result.skipped)).toBe(4)
    expect((await db.settings.get('settings'))?.a4Hz).toBe(440)
  })

  it('restores settings over untouched defaults, but keeps settings the user changed', async () => {
    await seed(db) // a4Hz 442, edited by the user
    await db.settings.update('settings', { editedAt: 1 })
    const backup = await exportData(db)

    const fresh = createDatabase(`backup-fresh-${n}`)
    await fresh.open()
    // Created on first open; only the theme was picked, which is not a settings edit.
    await saveSettings(fresh, { persistRequestedAt: 5, theme: 'dark' })
    const restored = await importData(fresh, backup)
    expect(restored.added.settings).toBe(1)
    expect(await fresh.settings.get('settings')).toMatchObject({
      a4Hz: 442,
      persistRequestedAt: 5,
      theme: 'dark',
    })

    await saveSettings(fresh, { a4Hz: 415, editedAt: 10 })
    const second = await importData(fresh, backup)
    expect(second.skipped.settings).toBe(1)
    expect((await fresh.settings.get('settings'))?.a4Hz).toBe(415)
    await fresh.delete()
  })

  it('merges records from another device by id', async () => {
    await seed(db)
    const other = createDatabase(`backup-other-${n}`)
    await other.open()
    await seed(other)
    const result = await importData(db, await exportData(other))
    expect(result.added.trials).toBe(1)
    expect(result.added.assessments).toBe(1)
    expect(result.skipped.settings).toBe(1)
    expect(result.skipped.skillState).toBe(1)
    expect(await db.trials.count()).toBe(2)
    await other.delete()
  })

  it('round-trips Chạy gam takes (FR-SC-09)', async () => {
    await addScaleRun(db, {
      tonic: 'G',
      pattern: 'melodicMinor',
      mode: 'along',
      accompaniment: 'full',
      bpm: 72,
      notesPerBeat: 2,
      click: true,
      a4Hz: 440,
      toleranceCents: 10,
      notes: [
        { midi: 55, status: 'ok', cents: 2 },
        { midi: 57, status: 'wrong', cents: -96, playedMidi: 56 },
        { midi: 58, status: 'missed', cents: null },
      ],
      counts: { ok: 1, flat: 0, sharp: 0, wrong: 1, missed: 1 },
      meanAbsCents: 2,
    })
    const backup = validateBackup(JSON.parse(JSON.stringify(await exportData(db))))
    expect(backup.tables.scaleRuns).toHaveLength(1)
    const other = createDatabase(`backup-runs-${n}`)
    await other.open()
    const { added } = await importData(other, backup)
    expect(added.scaleRuns).toBe(1)
    expect(await other.scaleRuns.toArray()).toEqual(backup.tables.scaleRuns)
    expect((await storedCounts(other)).scaleRuns).toBe(1)
    await other.delete()
  })

  it('counts what each table holds', async () => {
    await seed(db)
    expect(await storedCounts(db)).toMatchObject({
      settings: 1,
      trials: 1,
      assessments: 1,
      skillState: 1,
      playTakes: 0,
    })
  })
})

describe('validateBackup', () => {
  const good = () => ({
    app: 'violin-ear-trainer',
    schemaVersion: 1,
    exportedAt: 'x',
    tables: { trials: [{ id: 'a' }] },
  })

  it('accepts older or equal schema and fills missing tables', () => {
    const b = validateBackup(good())
    expect(b.tables.trials).toHaveLength(1)
    expect(b.tables.sessions).toEqual([])
  })

  it.each([
    ['null', null],
    ['other app', { ...good(), app: 'something' }],
    ['newer schema', { ...good(), schemaVersion: 99 }],
    ['no tables', { ...good(), tables: undefined }],
    ['table not an array', { ...good(), tables: { trials: {} } }],
    ['record without id', { ...good(), tables: { trials: [{ x: 1 }] } }],
  ])('rejects %s', (_, data) => {
    expect(() => validateBackup(data)).toThrow(BackupError)
  })
})

describe('helpers', () => {
  it('names files by date', () => {
    expect(backupFileName(new Date(2026, 10, 9))).toBe('violin-ear-trainer-2026-11-09.json')
  })

  it('reminds every 7 days, or a week after the first data without any backup', () => {
    const day = 86_400_000
    const now = 100 * day
    expect(needsBackupReminder(undefined, undefined, now)).toBe(false)
    expect(needsBackupReminder(undefined, now - 3 * day, now)).toBe(false)
    expect(needsBackupReminder(undefined, now - 8 * day, now)).toBe(true)
    expect(needsBackupReminder(now - 2 * day, now - 30 * day, now)).toBe(false)
    expect(needsBackupReminder(now - 7 * day, now - 30 * day, now)).toBe(true)
  })
})
