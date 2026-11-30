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
import { midiToHz } from '../theory/pitch'
import { pick, type Rng } from './rng'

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
export function makeIdentTrial(key: KeyId, rng: Rng, previous?: Degree): IdentTrial {
  const tonic = identTonic(key)
  const degree = pick(rng, previous ? DEGREES.filter((d) => d !== previous) : DEGREES)
  return { key, tonicMidi: tonic, degree, midi: degreeToMidi(degree, tonic) }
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
  tones.push({ hz: midiToHz(trial.midi, a4Hz), duration: TARGET_S, timbre: 'violin', offset: t })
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
