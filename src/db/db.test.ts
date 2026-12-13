import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type VetDatabase } from './db'
import { isStoragePersisted, requestPersistentStorage } from './persistence'
import {
  addAssessment,
  addPlayTake,
  addTrial,
  endSession,
  getSettings,
  getSkillState,
  listAssessments,
  newRecord,
  saveSettings,
  saveSkillState,
  startSession,
  trialsForModule,
} from './repo'
import { DEFAULT_SETTINGS, SCHEMA_VERSION, type TrialRecord } from './schema'

let db: VetDatabase
let n = 0

beforeEach(async () => {
  db = createDatabase(`test-${++n}`)
  await db.open()
})

afterEach(async () => {
  await db.delete()
})

const trial = (module: TrialRecord['module'], isCorrect = true) => ({
  module,
  exerciseType: 'higher-lower',
  timbre: 'sine' as const,
  referenceHz: 440,
  targetHz: 445,
  deviationCents: 19.6,
  correctAnswer: 'higher',
  userAnswer: isCorrect ? 'higher' : 'lower',
  isCorrect,
  reactionMs: 800,
  staircaseLevel: 19.6,
})

describe('newRecord (FR-ST-05)', () => {
  it('stamps a UUID, timestamps and the schema version', () => {
    const r = newRecord<TrialRecord>(trial('discrim'), 1234)
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(r.createdAt).toBe(1234)
    expect(r.updatedAt).toBe(1234)
    expect(r.schemaVersion).toBe(SCHEMA_VERSION)
  })

  it('keeps an explicit id', () => {
    expect(newRecord<TrialRecord>({ ...trial('discrim'), id: 'x' }).id).toBe('x')
  })
})

describe('settings', () => {
  it('returns defaults before anything is saved', async () => {
    const s = await getSettings(db)
    expect(s).toMatchObject({ id: 'settings', ...DEFAULT_SETTINGS })
    expect(s.a4Hz).toBe(440)
  })

  it('saves a patch and keeps the rest', async () => {
    await saveSettings(db, { a4Hz: 442 })
    await saveSettings(db, { noteNaming: 'solfege' })
    const s = await getSettings(db)
    expect(s.a4Hz).toBe(442)
    expect(s.noteNaming).toBe('solfege')
    expect(s.inTuneToleranceCents).toBe(10)
    expect(await db.settings.count()).toBe(1)
  })
})

describe('trials, assessments, takes, sessions', () => {
  it('stores trials and queries them by module', async () => {
    await addTrial(db, trial('discrim'))
    await addTrial(db, trial('inton', false))
    await addTrial(db, trial('discrim', false))
    const discrim = await trialsForModule(db, 'discrim')
    expect(discrim).toHaveLength(2)
    expect(discrim.every((t) => t.module === 'discrim')).toBe(true)
  })

  it('lists assessments oldest first', async () => {
    const base = {
      timbre: 'sine' as const,
      register: 'A4-E5' as const,
      reversals: [],
      trialCount: 40,
    }
    await addAssessment(db, { ...base, thresholdCents: 28 })
    await new Promise((r) => setTimeout(r, 2))
    await addAssessment(db, { ...base, thresholdCents: 22 })
    expect((await listAssessments(db)).map((a) => a.thresholdCents)).toEqual([28, 22])
  })

  it('stores play takes', async () => {
    const take = await addPlayTake(db, {
      targetMidi: 69,
      targetHz: 440,
      measuredCentsMedian: -12,
      pitchTrace: [[0.2, -11]],
      selfJudgement: 'in-tune',
      actualJudgement: 'flat',
      matched: false,
    })
    expect(await db.playTakes.get(take.id)).toEqual(take)
  })

  it('starts and ends a session', async () => {
    const s = await startSession(db, [{ tier: 1, minutes: 2 }], 1000)
    await endSession(db, s.id, 5000)
    expect(await db.sessions.get(s.id)).toMatchObject({ startedAt: 1000, endedAt: 5000 })
  })
})

describe('skill state', () => {
  it('creates then updates a state keyed by module and variant', async () => {
    expect(await getSkillState(db, 'discrim:higher-lower:sine')).toBeUndefined()
    const first = await saveSkillState(db, 'discrim:higher-lower:sine', { currentDeltaCents: 50 })
    const second = await saveSkillState(db, 'discrim:higher-lower:sine', { currentDeltaCents: 30 })
    expect(second.id).toBe(first.id)
    expect(second.createdAt).toBe(first.createdAt)
    expect((await getSkillState(db, 'discrim:higher-lower:sine'))?.currentDeltaCents).toBe(30)
  })
})

describe('persistent storage (FR-ST-02)', () => {
  it('returns null without the Storage API', async () => {
    expect(await requestPersistentStorage(undefined)).toBeNull()
    expect(await isStoragePersisted(undefined)).toBeNull()
  })

  it('passes through the browser answer and swallows errors', async () => {
    const ok = {
      persist: async () => true,
      persisted: async () => true,
    } as unknown as StorageManager
    expect(await requestPersistentStorage(ok)).toBe(true)
    expect(await isStoragePersisted(ok)).toBe(true)
    const failing = {
      persist: async () => {
        throw new Error('nope')
      },
      persisted: async () => {
        throw new Error('nope')
      },
    } as unknown as StorageManager
    expect(await requestPersistentStorage(failing)).toBe(false)
    expect(await isStoragePersisted(failing)).toBe(false)
  })
})

describe('recentTrials', () => {
  it('returns the newest trials of a module first', async () => {
    const { recentTrials } = await import('./repo')
    for (let i = 0; i < 5; i++) {
      await addTrial(db, { ...trial('ident'), reactionMs: i })
      await new Promise((r) => setTimeout(r, 2))
    }
    await addTrial(db, trial('discrim'))
    const recent = await recentTrials(db, 'ident', 3)
    expect(recent.map((t) => t.reactionMs)).toEqual([4, 3, 2])
  })
})

describe('scale takes (schema v2)', () => {
  it('stores scale takes and includes them in backups', async () => {
    const { addScaleTake } = await import('./repo')
    const { exportData } = await import('./backup')
    const take = await addScaleTake(db, {
      key: 'D',
      octaves: 1,
      notes: [
        { midi: 62, cents: -4 },
        { midi: 64, cents: null },
      ],
      found: 1,
      total: 2,
      meanAbsCents: 4,
    })
    expect(await db.scaleTakes.get(take.id)).toEqual(take)
    expect((await exportData(db)).tables.scaleTakes).toHaveLength(1)
  })
})

describe('scale runs (schema v3, FR-SC-09)', () => {
  const fields = (tonic: string, pattern: string, ok: number) => ({
    tonic,
    pattern,
    mode: 'self' as const,
    bpm: 60,
    notesPerBeat: 1 as const,
    click: true,
    a4Hz: 440,
    toleranceCents: 10,
    notes: [{ midi: 55, status: 'ok' as const, cents: 3 }],
    counts: { ok, flat: 0, sharp: 0, wrong: 0, missed: 0 },
    meanAbsCents: 3,
  })

  it('lists the latest takes of one run, newest first', async () => {
    const { addScaleRun, recentScaleRuns, oldestPracticeAt } = await import('./repo')
    await addScaleRun(db, fields('G', 'major', 1), 1000)
    await addScaleRun(db, fields('G', 'major', 2), 3000)
    await addScaleRun(db, fields('G', 'harmonicMinor', 3), 2000)
    await addScaleRun(db, fields('A', 'major', 4), 4000)
    const g = await recentScaleRuns(db, 'G', 'major')
    expect(g.map((r) => r.counts.ok)).toEqual([2, 1])
    expect(await recentScaleRuns(db, 'G', 'major', 1)).toHaveLength(1)
    expect(g[0]).toMatchObject({ schemaVersion: SCHEMA_VERSION, createdAt: 3000, updatedAt: 3000 })
    expect(await oldestPracticeAt(db)).toBe(1000)
  })

  it('stores typed pieces and deletes a piece with its takes (schema v4, FR-SC-12)', async () => {
    const { addPiece, addScaleRun, deletePiece, listPieces, recentScaleRuns, updatePiece } =
      await import('./repo')
    const piece = { text: 'C4 E4 G4:2', keySignature: 0, beats: 4 as const, bpm: 60 }
    const a = await addPiece(db, { ...piece, title: 'Hohmann 31' }, 1000)
    const b = await addPiece(db, { ...piece, title: 'Khác' }, 2000)
    await updatePiece(db, a.id, { bpm: 72 }, 3000)
    expect((await listPieces(db)).map((p) => [p.title, p.bpm])).toEqual([
      ['Hohmann 31', 72],
      ['Khác', 60],
    ])
    await addScaleRun(db, fields('piece', a.id, 1), 1000)
    await addScaleRun(db, fields('piece', b.id, 2), 1000)
    await deletePiece(db, a.id)
    expect((await listPieces(db)).map((p) => p.id)).toEqual([b.id])
    expect(await recentScaleRuns(db, 'piece', a.id)).toEqual([])
    expect(await recentScaleRuns(db, 'piece', b.id)).toHaveLength(1)
  })

  it('keeps scores to listen to (schema v5, FR-LS-03)', async () => {
    const { addScore, deleteScore, listScores, updateScore } = await import('./repo')
    const a = await addScore(db, { title: 'Sonatina', fileName: 'a.mxl', xml: '<x/>' }, 1000)
    await addScore(db, { title: 'Minuet', fileName: 'b.musicxml', xml: '<y/>' }, 2000)
    await updateScore(db, a.id, { bpm: 80, muted: [1] })
    expect((await listScores(db)).map((s) => [s.title, s.bpm, s.muted])).toEqual([
      ['Sonatina', 80, [1]],
      ['Minuet', undefined, undefined],
    ])
    await deleteScore(db, a.id)
    expect((await listScores(db)).map((s) => s.title)).toEqual(['Minuet'])
  })
})

describe('insights (FR-SE-01 P1, FR-PR-03)', () => {
  it('collects tier evidence from skills, trials and takes', async () => {
    const { loadTierEvidence } = await import('./insights')
    expect(await loadTierEvidence(db)).toEqual({
      tier1LevelCents: undefined,
      tier2LevelCents: undefined,
      tier3Accuracy: undefined,
      tier4Calibration: undefined,
    })
    await saveSkillState(db, 'discrim:higher-lower:sine', { currentDeltaCents: 24 })
    await saveSkillState(db, 'inton:P5', { currentDeltaCents: 20 })
    await saveSkillState(db, 'inton:P1', { currentDeltaCents: 10 })
    await addTrial(db, { ...trial('ident'), isCorrect: true })
    await addTrial(db, { ...trial('ident'), isCorrect: false })
    const e = await loadTierEvidence(db)
    expect(e).toMatchObject({ tier1LevelCents: 24, tier2LevelCents: 15, tier3Accuracy: 0.5 })
  })

  it('reports an in-tune-called-sharp tendency in tier 2', async () => {
    const { loadBiasFindings } = await import('./insights')
    for (let i = 0; i < 12; i++) {
      await addTrial(db, {
        ...trial('inton'),
        exerciseType: 'drone-P5',
        correctAnswer: 'in-tune',
        userAnswer: i < 8 ? 'sharp' : 'in-tune',
      })
    }
    const findings = await loadBiasFindings(db)
    expect(findings[0]!.id).toBe('Nghe phô:in-tune-as-sharp')
  })
})
