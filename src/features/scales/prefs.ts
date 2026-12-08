import type { ScalePrefs } from '../../db/schema'

/** Defaults of the remembered choices (FR-SC-07: 60 BPM, one note per beat). */
export const DEFAULT_SCALE_PREFS: ScalePrefs = {
  bpm: 60,
  notesPerBeat: 1,
  click: true,
  along: 'full',
}
