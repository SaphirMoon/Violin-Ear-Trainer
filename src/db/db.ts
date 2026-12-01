import Dexie, { type EntityTable } from 'dexie'
import type {
  AssessmentRecord,
  PlayTakeRecord,
  SessionRecord,
  ScaleTakeRecord,
  SettingsRecord,
  SkillStateRecord,
  TrialRecord,
} from './schema'

export type VetDatabase = Dexie & {
  settings: EntityTable<SettingsRecord, 'id'>
  sessions: EntityTable<SessionRecord, 'id'>
  trials: EntityTable<TrialRecord, 'id'>
  assessments: EntityTable<AssessmentRecord, 'id'>
  playTakes: EntityTable<PlayTakeRecord, 'id'>
  skillState: EntityTable<SkillStateRecord, 'id'>
  scaleTakes: EntityTable<ScaleTakeRecord, 'id'>
}

export const DB_NAME = 'violin-ear-trainer'

/** Local-first storage in IndexedDB (FR-PR-02). */
export function createDatabase(name: string = DB_NAME): VetDatabase {
  const db = new Dexie(name) as VetDatabase
  db.version(1).stores({
    settings: 'id',
    sessions: 'id, startedAt',
    trials: 'id, sessionId, module, createdAt, [module+createdAt]',
    assessments: 'id, createdAt, [timbre+register]',
    playTakes: 'id, sessionId, createdAt',
    skillState: 'id',
  })
  // v1 (2026-12): scale takes for FR-PL-05. Existing tables are unchanged.
  db.version(2).stores({ scaleTakes: 'id, createdAt' })
  return db
}

let shared: VetDatabase | null = null

/** The app's database, opened lazily. */
export function getDatabase(): VetDatabase {
  shared ??= createDatabase()
  return shared
}
