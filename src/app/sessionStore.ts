import { create } from 'zustand'
import { getDatabase } from '../db/db'
import { addPlayTake, addScaleTake, addTrial, endSession, startSession } from '../db/repo'
import type { PlayTakeRecord, ScaleTakeRecord, TrialRecord } from '../db/schema'
import { BREAK_AFTER_MS, continuousPracticeStart } from '../training/progress'
import { DEFAULT_SESSION_BLOCKS, type SessionBlock } from '../training/sessionPlan'
import { TIER_ROUTES, hrefFor, type RouteId } from './routes'

export interface ActiveSession {
  id: string
  startedAt: number
  blocks: readonly SessionBlock[]
  index: number
  blockStartedAt: number
}

export interface FinishedSession {
  id: string
  minutes: number
  trials: number
}

interface SessionState {
  active: ActiveSession | null
  lastFinished: FinishedSession | null
  /** Timestamps of recent answers, for the 20-minute break reminder (FR-SE-02). */
  activity: number[]
  /** Run start the user already dismissed a break reminder for. */
  dismissedRun: number | null
  start: (blocks?: readonly SessionBlock[]) => Promise<void>
  next: () => Promise<void>
  finish: () => Promise<void>
  noteActivity: (at?: number) => void
  dismissBreak: () => void
  clearFinished: () => void
}

export function routeForTier(tier: number): RouteId {
  return TIER_ROUTES.find((r) => r.tier === tier)!.id as RouteId
}

function go(route: RouteId) {
  window.location.hash = hrefFor(route)
}

/** Guided "today's session" (FR-SE-01) and practice activity tracking. */
export const useSession = create<SessionState>((set, get) => ({
  active: null,
  lastFinished: null,
  activity: [],
  dismissedRun: null,
  start: async (blocks = DEFAULT_SESSION_BLOCKS) => {
    const now = Date.now()
    const record = await startSession(getDatabase(), [...blocks], now)
    set({
      active: {
        id: record.id,
        startedAt: now,
        blocks,
        index: 0,
        blockStartedAt: now,
      },
      lastFinished: null,
    })
    go(routeForTier(blocks[0]!.tier))
  },
  next: async () => {
    const a = get().active
    if (!a) return
    if (a.index + 1 >= a.blocks.length) return get().finish()
    const index = a.index + 1
    set({ active: { ...a, index, blockStartedAt: Date.now() } })
    go(routeForTier(a.blocks[index]!.tier))
  },
  finish: async () => {
    const a = get().active
    if (!a) return
    const now = Date.now()
    const db = getDatabase()
    await endSession(db, a.id, now)
    const trials =
      (await db.trials.where('sessionId').equals(a.id).count()) +
      (await db.playTakes.where('sessionId').equals(a.id).count())
    set({
      active: null,
      lastFinished: {
        id: a.id,
        minutes: Math.max(1, Math.round((now - a.startedAt) / 60_000)),
        trials,
      },
    })
    go('home')
  },
  noteActivity: (at = Date.now()) => {
    // Keep only what can matter for a 20-minute run with 5-minute gaps.
    const horizon = at - BREAK_AFTER_MS * 3
    set({ activity: [...get().activity.filter((t) => t > horizon), at] })
  },
  dismissBreak: () => set({ dismissedRun: continuousPracticeStart(get().activity) }),
  clearFinished: () => set({ lastFinished: null }),
}))

type Fields<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'schemaVersion' | 'sessionId'>

/** Saves an answer, tagged with the active session, and counts it as practice activity. */
export function recordTrial(fields: Fields<TrialRecord>) {
  const { active, noteActivity } = useSession.getState()
  noteActivity()
  return addTrial(getDatabase(), { ...fields, sessionId: active?.id })
}

export function recordScaleTake(fields: Fields<ScaleTakeRecord>) {
  const { active, noteActivity } = useSession.getState()
  noteActivity()
  return addScaleTake(getDatabase(), { ...fields, sessionId: active?.id })
}

export function recordTake(fields: Fields<PlayTakeRecord>) {
  const { active, noteActivity } = useSession.getState()
  noteActivity()
  return addPlayTake(getDatabase(), { ...fields, sessionId: active?.id })
}
