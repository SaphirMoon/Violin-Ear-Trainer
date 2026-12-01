import type { ToneSpec } from '../audio/synth'
import {
  DEGREES,
  DEFAULT_UNLOCKED_KEYS,
  cadence,
  degreeSpelling,
  degreeToMidi,
  tonicMidi,
  type Degree,
  type KeyId,
} from '../theory/keys'
import { formatNote, type NoteNaming } from '../theory/notes'
import { hzFromCents, midiToHz } from '../theory/pitch'
import { intervalRatio, type IntervalName } from '../theory/intervals'
import type { Judgement } from './judgement'
import { pick, type Rng } from './rng'
import { weightedPick } from './spaced'
import { TRAINING_STAIRCASE, type StaircaseConfig } from './staircase'

/** How the key is established before each note (FR-ID-01). */
export type KeyContext = 'cadence' | 'arpeggio' | 'drone'

export const KEY_CONTEXT_LABELS: Readonly<Record<KeyContext, string>> = {
  arpeggio: 'Rải hợp âm 1–3–5–8',
  cadence: 'Hợp âm I–IV–V–I',
  drone: 'Âm nền chủ âm',
}

/** Tonic octave per key: keeps tonic and the seven degrees inside first position (G3–B5). */
const TONIC_OCTAVE: Readonly<Record<KeyId, number>> = { G: 4, D: 4, A: 4, C: 4, F: 4, Bb: 4 }

export function identTonic(key: KeyId): number {
  return tonicMidi(key, TONIC_OCTAVE[key])
}

export interface IdentTrial {
  key: KeyId
  tonicMidi: number
  degree: Degree
  midi: number
}

/** Picks a degree 1–7 in the key, avoiding an immediate repeat. */
/** Picks a degree, avoiding an immediate repeat; weights bring back degrees often missed (FR-ID-05). */
export function makeIdentTrial(
  key: KeyId,
  rng: Rng,
  previous?: Degree,
  weights: ReadonlyMap<Degree, number> = new Map(),
): IdentTrial {
  const tonic = identTonic(key)
  const degree = weightedPick(rng, DEGREES, weights, previous)
  return { key, tonicMidi: tonic, degree, midi: degreeToMidi(degree, tonic) }
}

/** Interval from the tonic for each major-scale degree. */
const DEGREE_INTERVAL: Readonly<Record<Degree, IntervalName>> = {
  1: 'P1',
  2: 'M2',
  3: 'M3',
  4: 'P4',
  5: 'P5',
  6: 'M6',
  7: 'M7',
}

/**
 * In-tune pitch of a degree: over a tonic drone it is the just ratio (project decision), with a
 * cadence or arpeggio it is equal temperament.
 */
export function degreeReferenceHz(trial: IdentTrial, context: KeyContext, a4Hz: number): number {
  if (context !== 'drone') return midiToHz(trial.midi, a4Hz)
  return midiToHz(trial.tonicMidi, a4Hz) * intervalRatio(DEGREE_INTERVAL[trial.degree], 'just')
}

/** FR-ID-04: "which degree, and is it in tune?" */
export interface IdentTuneTrial extends IdentTrial {
  referenceHz: number
  targetHz: number
  offsetCents: number
  correctJudgement: Judgement
}

export const IDENT_TUNE_STAIRCASE: Readonly<StaircaseConfig> = {
  ...TRAINING_STAIRCASE,
  startLevel: 30,
}

export function makeIdentTuneTrial(
  key: KeyId,
  levelCents: number,
  context: KeyContext,
  a4Hz: number,
  rng: Rng,
  previous?: Degree,
  weights?: ReadonlyMap<Degree, number>,
): IdentTuneTrial {
  const base = makeIdentTrial(key, rng, previous, weights)
  const correctJudgement = pick<Judgement>(rng, ['flat', 'in-tune', 'sharp'])
  const offsetCents =
    correctJudgement === 'flat' ? -levelCents : correctJudgement === 'sharp' ? levelCents : 0
  const referenceHz = degreeReferenceHz(base, context, a4Hz)
  return {
    ...base,
    referenceHz,
    targetHz: hzFromCents(referenceHz, offsetCents),
    offsetCents,
    correctJudgement,
  }
}

export interface IdentTuneResult {
  degreeCorrect: boolean
  tuneCorrect: boolean
  correct: boolean
}

export function answerIdentTune(
  trial: IdentTuneTrial,
  degree: Degree,
  judgement: Judgement,
): IdentTuneResult {
  const degreeCorrect = degree === trial.degree
  const tuneCorrect = judgement === trial.correctJudgement
  return { degreeCorrect, tuneCorrect, correct: degreeCorrect && tuneCorrect }
}

export interface IdentResult {
  correct: boolean
  answer: Degree
  trial: IdentTrial
}

export function answerIdent(trial: IdentTrial, answer: Degree): IdentResult {
  return { correct: answer === trial.degree, answer, trial }
}

/** Label for a degree button: the note name in the key, e.g. "Fa♯" for degree 7 of G major. */
export function degreeName(key: KeyId, degree: Degree, naming: NoteNaming): string {
  return formatNote(degreeSpelling(key, degree), { naming, withOctave: false })
}

const CHORD_S = 0.7
const CHORD_GAP_S = 0.08
const CONTEXT_PAUSE_S = 0.6
const ARPEGGIO_NOTE_S = 0.42
/** Tonic arpeggio up to the octave: degrees 1, 3, 5 and 8. */
const ARPEGGIO_STEPS = [0, 4, 7, 12]
export const TARGET_S = 1.2

/**
 * Audio for one trial. Cadence context: I–IV–V–I chords then the note. Drone context: the
 * caller keeps a tonic drone sounding and only the note is scheduled here.
 */
export function identTones(
  trial: IdentTrial,
  context: KeyContext,
  a4Hz: number,
  { includeContext = true } = {},
): { tones: ToneSpec[]; targetIndex: number } {
  const tones: ToneSpec[] = []
  let t = 0
  if (context === 'cadence' && includeContext) {
    for (const chord of cadence(trial.tonicMidi)) {
      for (const m of chord) {
        tones.push({
          hz: midiToHz(m, a4Hz),
          duration: CHORD_S,
          timbre: 'complex',
          offset: t,
          gainDb: -9,
        })
      }
      t += CHORD_S + CHORD_GAP_S
    }
    t += CONTEXT_PAUSE_S - CHORD_GAP_S
  } else if (context === 'arpeggio' && includeContext) {
    for (const step of ARPEGGIO_STEPS) {
      tones.push({
        hz: midiToHz(trial.tonicMidi + step, a4Hz),
        duration: ARPEGGIO_NOTE_S,
        timbre: 'complex',
        offset: t,
        gainDb: -3,
      })
      t += ARPEGGIO_NOTE_S
    }
    t += CONTEXT_PAUSE_S
  } else if (context === 'drone' && includeContext) {
    t = 1.0 // let the drone settle before the note
  }
  const targetHz =
    'targetHz' in trial ? (trial as IdentTuneTrial).targetHz : midiToHz(trial.midi, a4Hz)
  tones.push({ hz: targetHz, duration: TARGET_S, timbre: 'violin', offset: t })
  return { tones, targetIndex: tones.length - 1 }
}

/** Accuracy per degree, for spotting which degrees are confused. */
export function accuracyByDegree(results: readonly IdentResult[]): Record<Degree, number | null> {
  const out = {} as Record<Degree, number | null>
  for (const d of DEGREES) {
    const rs = results.filter((r) => r.trial.degree === d)
    out[d] = rs.length ? rs.filter((r) => r.correct).length / rs.length : null
  }
  return out
}

export const IDENT_KEYS: readonly KeyId[] = DEFAULT_UNLOCKED_KEYS
