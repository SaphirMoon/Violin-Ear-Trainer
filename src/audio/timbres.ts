/** Timbres for generated tones (FR-AU-02). */
export type Timbre = 'sine' | 'complex' | 'violin'

export const TIMBRES: readonly Timbre[] = ['sine', 'complex', 'violin']

export const TIMBRE_LABELS: Readonly<Record<Timbre, string>> = {
  sine: 'Sóng sine',
  complex: 'Âm phức',
  violin: 'Violin',
}

/** Highest harmonic present in each timbre: decides which intervals can produce beats. */
export const TIMBRE_PARTIALS: Readonly<Record<Timbre, number>> = {
  sine: 1,
  complex: 8,
  violin: 16,
}

/** Complex tone: 8 harmonics with 1/n amplitudes. */
export const COMPLEX_HARMONICS: readonly number[] = Array.from({ length: 8 }, (_, i) => 1 / (i + 1))

export interface FilterSpec {
  type: BiquadFilterType
  frequency: number
  Q: number
  gain?: number
}

/**
 * MVP violin: a sawtooth (bowed-string source) shaped by a body resonance chain.
 * Peaks near the main air/body modes (~280 Hz), a mid resonance (~1.1 kHz) and the
 * "bridge hill" (~2.8 kHz); a gentle low-pass removes the synthetic top end.
 */
export const VIOLIN_FILTERS: readonly FilterSpec[] = [
  { type: 'peaking', frequency: 280, Q: 1.2, gain: 6 },
  { type: 'peaking', frequency: 1100, Q: 1.0, gain: 3 },
  { type: 'peaking', frequency: 2800, Q: 1.4, gain: 7 },
  { type: 'lowpass', frequency: 5200, Q: 0.7 },
]

/**
 * Per-timbre output trim so the three timbres sound about equally loud;
 * loudness must not become a cue for the answer. Calibrated by RMS (see e2e/audio.spec.ts).
 */
export const TIMBRE_TRIM: Readonly<Record<Timbre, number>> = {
  sine: 0.4,
  complex: 0.54,
  violin: 0.37,
}

/**
 * Trim for the recorded violin (samples are normalised to −20 dBFS RMS over the sustain),
 * calibrated to the same loudness as the other timbres in e2e/audio.spec.ts.
 */
export const VIOLIN_SAMPLE_TRIM = 3.2
