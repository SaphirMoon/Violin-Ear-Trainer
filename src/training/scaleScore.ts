import { hzToMidi } from '../theory/pitch'
import type { NoteSegment } from './scale'

/**
 * Scoring of a scale or arpeggio run (FR-SC-08): every expected note is in tune, flat, sharp,
 * a wrong note (more than 50 cents off and nearer another semitone) or missed.
 */
export type NoteStatus = 'ok' | 'flat' | 'sharp' | 'wrong' | 'missed'

export const NOTE_STATUSES: readonly NoteStatus[] = ['ok', 'flat', 'sharp', 'wrong', 'missed']

export interface RunNoteResult {
  midi: number
  status: NoteStatus
  /** Deviation from the expected equal-tempered note; null when missed. */
  cents: number | null
  /** Nearest semitone of a wrong note (what was played instead). */
  playedMidi?: number
}

/** Classifies one measured pitch against the expected note. */
export function classifyNote(
  expectedMidi: number,
  hz: number | null,
  a4Hz: number,
  toleranceCents: number,
): RunNoteResult {
  if (hz === null || !(hz > 0)) return { midi: expectedMidi, status: 'missed', cents: null }
  const exact = hzToMidi(hz, a4Hz)
  const cents = (exact - expectedMidi) * 100
  const nearest = Math.round(exact)
  if (Math.abs(cents) > 50 && nearest !== expectedMidi) {
    return { midi: expectedMidi, status: 'wrong', cents, playedMidi: nearest }
  }
  const status = cents < -toleranceCents ? 'flat' : cents > toleranceCents ? 'sharp' : 'ok'
  return { midi: expectedMidi, status, cents }
}

/** Matching costs, in "notes": a perfect match is free, skipping a note costs one. */
const SKIP_EXPECTED = 1
const SKIP_SEGMENT = 0.8
/** Segments further than this from a note are never matched to it (a step and a half). */
const MAX_MATCH_CENTS = 150

/**
 * Aligns the held notes found in a free-tempo take (Tự kéo) with the expected run, in order,
 * by dynamic programming: a segment may match a note (cost grows with the distance in cents, so
 * F played instead of F♯ still matches as a wrong note), a note may be skipped (missed) and a
 * segment may be ignored (a slip or a repeated bow). Returns the median pitch per note.
 */
export function alignRun(
  segments: readonly NoteSegment[],
  expected: readonly number[],
  a4Hz: number,
): (number | null)[] {
  return alignRunSegments(segments, expected, a4Hz).map((s) => s?.medianHz ?? null)
}

/** As alignRun, but the matched segment per note (its times find the note in the recording). */
export function alignRunSegments(
  segments: readonly NoteSegment[],
  expected: readonly number[],
  a4Hz: number,
): (NoteSegment | null)[] {
  const S = segments.length
  const N = expected.length
  const segMidi = segments.map((s) => hzToMidi(s.medianHz, a4Hz))
  // cost[i][j]: best cost using the first i segments for the first j notes.
  const cost: number[][] = Array.from({ length: S + 1 }, () => new Array<number>(N + 1).fill(0))
  const move: number[][] = Array.from({ length: S + 1 }, () => new Array<number>(N + 1).fill(0))
  for (let j = 1; j <= N; j++) {
    cost[0]![j] = j * SKIP_EXPECTED
    move[0]![j] = 2
  }
  for (let i = 1; i <= S; i++) {
    cost[i]![0] = i * SKIP_SEGMENT
    move[i]![0] = 1
    for (let j = 1; j <= N; j++) {
      const dist = Math.abs(segMidi[i - 1]! - expected[j - 1]!) * 100
      let best = cost[i - 1]![j]! + SKIP_SEGMENT
      let how = 1
      const skip = cost[i]![j - 1]! + SKIP_EXPECTED
      if (skip < best) {
        best = skip
        how = 2
      }
      if (dist <= MAX_MATCH_CENTS) {
        const match = cost[i - 1]![j - 1]! + dist / 100
        if (match <= best) {
          best = match
          how = 0
        }
      }
      cost[i]![j] = best
      move[i]![j] = how
    }
  }
  const out: (NoteSegment | null)[] = new Array<NoteSegment | null>(N).fill(null)
  let i = S
  let j = N
  while (i > 0 || j > 0) {
    const how = move[i]![j]!
    if (how === 0) {
      out[j - 1] = segments[i - 1]!
      i--
      j--
    } else if (how === 1) {
      i--
    } else {
      j--
    }
  }
  return out
}

export function scoreMeasured(
  measured: readonly (number | null)[],
  expected: readonly number[],
  a4Hz: number,
  toleranceCents: number,
): RunNoteResult[] {
  return expected.map((m, i) => classifyNote(m, measured[i] ?? null, a4Hz, toleranceCents))
}

export type StatusCounts = Record<NoteStatus, number>

export interface RunSummary {
  counts: StatusCounts
  total: number
  /** Mean |cents| over notes that were played on the right note (in tune, flat or sharp). */
  meanAbsCents: number | null
  /** Up to `worst` note indexes furthest out of tune (flat or sharp), worst first. */
  worst: number[]
}

export function summarizeRun(results: readonly RunNoteResult[], worst = 3): RunSummary {
  const counts = Object.fromEntries(NOTE_STATUSES.map((s) => [s, 0])) as StatusCounts
  for (const r of results) counts[r.status]++
  const pitched = results.filter((r) => r.status !== 'missed' && r.status !== 'wrong')
  const meanAbsCents = pitched.length
    ? pitched.reduce((s, r) => s + Math.abs(r.cents!), 0) / pitched.length
    : null
  const offenders = results
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.status === 'flat' || r.status === 'sharp')
    .sort((a, b) => Math.abs(b.r.cents!) - Math.abs(a.r.cents!))
    .slice(0, worst)
    .map(({ i }) => i)
  return { counts, total: results.length, meanAbsCents, worst: offenders }
}

export interface RunComparison {
  /** Change in notes in tune (positive = more). */
  okDelta: number
  /** Change in mean |cents| (negative = closer); null if either take has none. */
  meanAbsDelta: number | null
}

/** This take against the previous take of the same run (FR-SC-08). */
export function compareRuns(
  current: Pick<RunSummary, 'counts' | 'meanAbsCents'>,
  previous: Pick<RunSummary, 'counts' | 'meanAbsCents'>,
): RunComparison {
  return {
    okDelta: current.counts.ok - previous.counts.ok,
    meanAbsDelta:
      current.meanAbsCents !== null && previous.meanAbsCents !== null
        ? current.meanAbsCents - previous.meanAbsCents
        : null,
  }
}
