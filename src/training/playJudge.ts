import type { IntervalName } from '../theory/intervals'
import { DEFAULT_UNLOCKED_KEYS, KEYS, degreeOfMidi, tonicMidi, type KeyId } from '../theory/keys'
import { midiToHz } from '../theory/pitch'
import { judgementOf, type Judgement } from './judgement'
import { pick, type Rng } from './rng'

/** Note sets for Play & Judge (FR-PL-03): open strings, or first position of a curriculum key. */
export type NoteSet = 'open' | KeyId

export const NOTE_SET_LABELS: Readonly<Record<NoteSet, string>> = {
  open: 'Dây buông',
  G: KEYS.G.label,
  D: KEYS.D.label,
  A: KEYS.A.label,
  C: KEYS.C.label,
  F: KEYS.F.label,
  Bb: KEYS.Bb.label,
}

export const PLAY_NOTE_SETS: readonly NoteSet[] = ['open', ...DEFAULT_UNLOCKED_KEYS]

/** First position on the violin: open G (G3) to fourth finger on E (B5). */
const FIRST_POSITION = { low: 55, high: 83 }
const OPEN_STRINGS = [55, 62, 69, 76]

/** Drone tonic per note set: the key's tonic in the violin's lowest octave, G3 for open strings. */
export function droneTonic(set: NoteSet): number {
  if (set === 'open') return 55
  const t = tonicMidi(set, 3)
  return t < FIRST_POSITION.low ? t + 12 : t
}

/**
 * Candidate target notes. With a drone, only notes a unison/octave or fifth above the drone
 * tonic are used, because "in tune" against a drone is judged by just ratios (project decision).
 */
export function targetNotes(set: NoteSet, withDrone: boolean): number[] {
  const base =
    set === 'open'
      ? OPEN_STRINGS
      : Array.from(
          { length: FIRST_POSITION.high - FIRST_POSITION.low + 1 },
          (_, i) => FIRST_POSITION.low + i,
        ).filter((m) => degreeOfMidi(set, m) !== null)
  if (!withDrone) return base
  const tonic = droneTonic(set)
  return base.filter((m) => m >= tonic && [0, 7].includes((m - tonic) % 12))
}

export interface PlayTarget {
  midi: number
  /** Frequency that counts as perfectly in tune. */
  referenceHz: number
  droneHz?: number
  droneInterval?: IntervalName
}

/** Reference pitch: equal temperament alone, or the just ratio over the drone (P1/P8 → 2^n, P5 → 3/2·2^n). */
export function makeTarget(midi: number, a4Hz: number, droneMidi?: number): PlayTarget {
  if (droneMidi === undefined) return { midi, referenceHz: midiToHz(midi, a4Hz) }
  const droneHz = midiToHz(droneMidi, a4Hz)
  const semis = midi - droneMidi
  const octaves = Math.floor(semis / 12)
  const isFifth = semis % 12 === 7
  const interval: IntervalName = isFifth ? 'P5' : semis === 0 ? 'P1' : 'P8'
  return {
    midi,
    droneHz,
    droneInterval: interval,
    referenceHz: droneHz * 2 ** octaves * (isFifth ? 1.5 : 1),
  }
}

export function pickTarget(
  set: NoteSet,
  withDrone: boolean,
  a4Hz: number,
  rng: Rng,
  previous?: number,
): PlayTarget {
  const notes = targetNotes(set, withDrone)
  const pool = notes.length > 1 ? notes.filter((m) => m !== previous) : notes
  const midi = pick(rng, pool)
  return makeTarget(midi, a4Hz, withDrone ? droneTonic(set) : undefined)
}

export interface TakeResult {
  selfJudgement: Judgement
  actualJudgement: Judgement
  matched: boolean
  medianCents: number
}

/** FR-PL-03: the player's own call against what the microphone measured. */
export function scoreTake(
  selfJudgement: Judgement,
  medianCents: number,
  toleranceCents: number,
): TakeResult {
  const actualJudgement = judgementOf(medianCents, toleranceCents)
  return { selfJudgement, actualJudgement, matched: selfJudgement === actualJudgement, medianCents }
}

/** Share of takes where self-judgement matched the microphone (calibration). */
export function calibration(takes: readonly { matched: boolean }[]): number | null {
  if (takes.length === 0) return null
  return takes.filter((t) => t.matched).length / takes.length
}
