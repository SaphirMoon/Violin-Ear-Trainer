/** Flat / in tune / sharp: the three answers of tiers 2 and 4. */
export type Judgement = 'flat' | 'in-tune' | 'sharp'

export const JUDGEMENTS: readonly Judgement[] = ['flat', 'in-tune', 'sharp']

export const JUDGEMENT_LABELS: Readonly<Record<Judgement, string>> = {
  flat: 'Non',
  'in-tune': 'Đúng',
  sharp: 'Già',
}

/** Plain-language hint shown with every label (user feedback: non/già are easy to mix up). */
export const JUDGEMENT_HINTS: Readonly<Record<Judgement, string>> = {
  flat: 'thấp hơn ♭',
  'in-tune': 'khớp nốt',
  sharp: 'cao hơn ♯',
}

/** "non (thấp hơn)", "đúng", "già (cao hơn)" for use inside sentences. */
export function judgementText(j: Judgement): string {
  if (j === 'in-tune') return 'đúng'
  return `${JUDGEMENT_LABELS[j].toLowerCase()} (${j === 'flat' ? 'thấp hơn' : 'cao hơn'})`
}

/** Classifies a deviation: within ±tolerance is in tune (tolerance inclusive). */
export function judgementOf(deviationCents: number, toleranceCents: number): Judgement {
  if (deviationCents < -toleranceCents) return 'flat'
  if (deviationCents > toleranceCents) return 'sharp'
  return 'in-tune'
}

/** Tuner colour zones (FR-PL-04): green within ±5, yellow within ±15, red beyond. */
export type TunerZone = 'good' | 'close' | 'off'

export function tunerZone(deviationCents: number): TunerZone {
  const abs = Math.abs(deviationCents)
  if (abs <= 5) return 'good'
  if (abs <= 15) return 'close'
  return 'off'
}

export const TUNER_ZONE_COLORS: Readonly<Record<TunerZone, string>> = {
  good: 'var(--color-in-tune)',
  close: 'var(--color-caution)',
  off: 'var(--color-sharp)',
}
