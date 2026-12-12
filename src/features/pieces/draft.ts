import type { PieceFields } from '../../db/repo'

/** What the piece editor changes. */
export type PieceDraft = Pick<PieceFields, 'title' | 'text' | 'keySignature' | 'beats'>

export const EMPTY_DRAFT: PieceDraft = { title: '', text: '', keySignature: 0, beats: 4 }

export function draftOf(piece: PieceDraft): PieceDraft {
  return {
    title: piece.title,
    text: piece.text,
    keySignature: piece.keySignature,
    beats: piece.beats,
  }
}
