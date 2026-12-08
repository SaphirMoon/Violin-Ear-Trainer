import type { RunNoteResult } from '../../training/scaleScore'

/** Colouring of one note after a take (FR-SC-03). */
export type NoteState = 'idle' | 'ok' | 'flat' | 'sharp' | 'wrong' | 'missed'

export const NOTE_STATE_COLORS: Readonly<Record<NoteState, string>> = {
  idle: 'currentColor',
  ok: 'var(--c-in-tune)',
  flat: 'var(--c-flat)',
  sharp: 'var(--c-sharp)',
  wrong: 'var(--c-caution)',
  missed: 'var(--c-fg-faint)',
}

export function signedCents(c: number): string {
  const r = Math.round(c)
  return r > 0 ? `+${r}` : r < 0 ? `−${-r}` : '0'
}

/** Short Vietnamese description of one note's result, also used as its tooltip. */
export function describeResult(
  r: RunNoteResult,
  name: string,
  playedName: (midi: number) => string,
): string {
  switch (r.status) {
    case 'ok':
      return `${name}: đúng (${signedCents(r.cents!)} cent)`
    case 'flat':
      return `${name}: non, thấp hơn ♭ (${signedCents(r.cents!)} cent)`
    case 'sharp':
      return `${name}: già, cao hơn ♯ (${signedCents(r.cents!)} cent)`
    case 'wrong':
      return `${name}: sai nốt, bạn kéo ${playedName(r.playedMidi!)}`
    case 'missed':
      return `${name}: bỏ sót`
  }
}
