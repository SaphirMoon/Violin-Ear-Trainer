import type { PieceFields } from '../../db/repo'
import { DEFAULT_BPM } from '../../training/rhythm'

/** What the piece editor changes. */
export type PieceDraft = Pick<PieceFields, 'title' | 'text' | 'keySignature' | 'beats' | 'bpm'>

export const EMPTY_DRAFT: PieceDraft = {
  title: '',
  text: '',
  keySignature: 0,
  beats: 4,
  bpm: DEFAULT_BPM,
}

export function draftOf(piece: PieceDraft): PieceDraft {
  return {
    title: piece.title,
    text: piece.text,
    keySignature: piece.keySignature,
    beats: piece.beats,
    bpm: piece.bpm,
  }
}
