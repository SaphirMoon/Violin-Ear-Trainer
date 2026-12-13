import Dexie from 'dexie'
import type { VetDatabase } from './db'
import {
  DEFAULT_SETTINGS,
  SCHEMA_VERSION,
  type AssessmentRecord,
  type BaseRecord,
  PIECE_TONIC,
  type ModuleId,
  type PieceRecord,
  type ScoreFileRecord,
  type PlayTakeRecord,
  type ScaleRunRecord,
  type ScaleTakeRecord,
  type SessionRecord,
  type SettingsRecord,
  type SkillStateRecord,
  type TrialRecord,
} from './schema'

type Fields<T extends BaseRecord> = Omit<T, keyof BaseRecord>

/** Stamps id, timestamps and schema version onto new data (FR-ST-05). */
export function newRecord<T extends BaseRecord>(
  fields: Fields<T> & { id?: string },
  now: number = Date.now(),
): T {
  return {
    ...fields,
    id: fields.id ?? crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    schemaVersion: SCHEMA_VERSION,
  } as T
}

// ---------- Settings ----------

export async function getSettings(db: VetDatabase): Promise<SettingsRecord> {
  const stored = await db.settings.get('settings')
  return stored ?? newRecord<SettingsRecord>({ id: 'settings', ...DEFAULT_SETTINGS })
}

export async function saveSettings(
  db: VetDatabase,
  patch: Partial<Fields<SettingsRecord>>,
): Promise<SettingsRecord> {
  const current = await getSettings(db)
  const next: SettingsRecord = { ...current, ...patch, id: 'settings', updatedAt: Date.now() }
  await db.settings.put(next)
  return next
}

// ---------- Training data ----------

export async function addTrial(db: VetDatabase, fields: Fields<TrialRecord>): Promise<TrialRecord> {
  const record = newRecord<TrialRecord>(fields)
  await db.trials.add(record)
  return record
}

export function trialsForModule(db: VetDatabase, module: ModuleId): Promise<TrialRecord[]> {
  return db.trials
    .where('[module+createdAt]')
    .between([module, Dexie.minKey], [module, Dexie.maxKey])
    .toArray()
}

/** The most recent `limit` trials of a module, newest first. */
export function recentTrials(
  db: VetDatabase,
  module: ModuleId,
  limit = 400,
): Promise<TrialRecord[]> {
  return db.trials
    .where('[module+createdAt]')
    .between([module, Dexie.minKey], [module, Dexie.maxKey])
    .reverse()
    .limit(limit)
    .toArray()
}

export async function addAssessment(
  db: VetDatabase,
  fields: Fields<AssessmentRecord>,
): Promise<AssessmentRecord> {
  const record = newRecord<AssessmentRecord>(fields)
  await db.assessments.add(record)
  return record
}

export function listAssessments(db: VetDatabase): Promise<AssessmentRecord[]> {
  return db.assessments.orderBy('createdAt').toArray()
}

export async function addPlayTake(
  db: VetDatabase,
  fields: Fields<PlayTakeRecord>,
): Promise<PlayTakeRecord> {
  const record = newRecord<PlayTakeRecord>(fields)
  await db.playTakes.add(record)
  return record
}

export async function startSession(
  db: VetDatabase,
  plan: SessionRecord['plan'],
  now: number = Date.now(),
): Promise<SessionRecord> {
  const record = newRecord<SessionRecord>({ startedAt: now, plan }, now)
  await db.sessions.add(record)
  return record
}

export async function endSession(db: VetDatabase, id: string, now: number = Date.now()) {
  await db.sessions.update(id, { endedAt: now, updatedAt: now })
}

export async function addScaleTake(
  db: VetDatabase,
  fields: Fields<ScaleTakeRecord>,
): Promise<ScaleTakeRecord> {
  const record = newRecord<ScaleTakeRecord>(fields)
  await db.scaleTakes.add(record)
  return record
}

export async function addScaleRun(
  db: VetDatabase,
  fields: Fields<ScaleRunRecord>,
  now: number = Date.now(),
): Promise<ScaleRunRecord> {
  const record = newRecord<ScaleRunRecord>(fields, now)
  await db.scaleRuns.add(record)
  return record
}

/** The latest takes of one run (tonic + pattern), newest first (FR-SC-09). */
export function recentScaleRuns(
  db: VetDatabase,
  tonic: string,
  pattern: string,
  limit = 8,
): Promise<ScaleRunRecord[]> {
  return db.scaleRuns
    .where('[tonic+pattern+createdAt]')
    .between([tonic, pattern, Dexie.minKey], [tonic, pattern, Dexie.maxKey])
    .reverse()
    .limit(limit)
    .toArray()
}

// ---------- Pieces (FR-SC-12) ----------

export type PieceFields = Fields<PieceRecord>

/** Every piece, oldest first (the order they were added). */
export function listPieces(db: VetDatabase): Promise<PieceRecord[]> {
  return db.pieces.orderBy('createdAt').toArray()
}

export async function addPiece(
  db: VetDatabase,
  fields: PieceFields,
  now: number = Date.now(),
): Promise<PieceRecord> {
  const record = newRecord<PieceRecord>(fields, now)
  await db.pieces.add(record)
  return record
}

export async function updatePiece(
  db: VetDatabase,
  id: string,
  patch: Partial<PieceFields>,
  now: number = Date.now(),
): Promise<void> {
  await db.pieces.update(id, { ...patch, updatedAt: now })
}

/** Deletes a piece and every take of it. */
export async function deletePiece(db: VetDatabase, id: string): Promise<void> {
  await db.transaction('rw', db.pieces, db.scaleRuns, async () => {
    await db.pieces.delete(id)
    await db.scaleRuns
      .where('[tonic+pattern+createdAt]')
      .between([PIECE_TONIC, id, Dexie.minKey], [PIECE_TONIC, id, Dexie.maxKey])
      .delete()
  })
}

// ---------- Scores to listen to (FR-LS-03) ----------

export type ScoreFileFields = Fields<ScoreFileRecord>

/** Every saved score, oldest first. */
export function listScores(db: VetDatabase): Promise<ScoreFileRecord[]> {
  return db.scores.orderBy('createdAt').toArray()
}

export async function addScore(
  db: VetDatabase,
  fields: ScoreFileFields,
  now: number = Date.now(),
): Promise<ScoreFileRecord> {
  const record = newRecord<ScoreFileRecord>(fields, now)
  await db.scores.add(record)
  return record
}

export async function updateScore(
  db: VetDatabase,
  id: string,
  patch: Partial<ScoreFileFields>,
  now: number = Date.now(),
): Promise<void> {
  await db.scores.update(id, { ...patch, updatedAt: now })
}

export async function deleteScore(db: VetDatabase, id: string): Promise<void> {
  await db.scores.delete(id)
}

// ---------- Adaptive state ----------

export function getSkillState(db: VetDatabase, key: string): Promise<SkillStateRecord | undefined> {
  return db.skillState.get(key)
}

export async function saveSkillState(
  db: VetDatabase,
  key: string,
  patch: Omit<Fields<SkillStateRecord>, 'key'>,
): Promise<SkillStateRecord> {
  const existing = await db.skillState.get(key)
  const now = Date.now()
  const record: SkillStateRecord = existing
    ? { ...existing, ...patch, key, updatedAt: now }
    : newRecord<SkillStateRecord>({ id: key, key, ...patch }, now)
  await db.skillState.put(record)
  return record
}

/** Earliest practice record (trial, assessment or take), for the backup reminder. */
export async function oldestPracticeAt(db: VetDatabase): Promise<number | undefined> {
  const firsts = await Promise.all([
    db.trials.orderBy('createdAt').first(),
    db.assessments.orderBy('createdAt').first(),
    db.playTakes.orderBy('createdAt').first(),
    db.scaleRuns.orderBy('createdAt').first(),
  ])
  const times = firsts.filter((r) => r !== undefined).map((r) => r!.createdAt)
  return times.length ? Math.min(...times) : undefined
}
