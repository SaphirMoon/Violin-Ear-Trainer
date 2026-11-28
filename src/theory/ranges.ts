import { noteToMidi } from './notes'
import { DEFAULT_A4_HZ, midiToHz } from './pitch'

export interface MidiRange {
  /** Lowest MIDI note, inclusive. */
  low: number
  /** Highest MIDI note, inclusive. */
  high: number
}

/** Playable range used for pitch detection (FR-PL-01): G3 (open G string) to E7. */
export const VIOLIN_RANGE: Readonly<MidiRange> = { low: noteToMidi('G3'), high: noteToMidi('E7') }

export type RegisterId = 'G3-D4' | 'D4-A4' | 'A4-E5' | 'E5-B5'

export interface Register extends MidiRange {
  id: RegisterId
  /** UI label. */
  label: string
}

/** Registers measured separately in the threshold assessment (FR-AS-03), one per string. */
export const REGISTERS: Readonly<Record<RegisterId, Register>> = {
  'G3-D4': { id: 'G3-D4', low: noteToMidi('G3'), high: noteToMidi('D4'), label: 'G3–D4 (dây Sol)' },
  'D4-A4': { id: 'D4-A4', low: noteToMidi('D4'), high: noteToMidi('A4'), label: 'D4–A4 (dây Rê)' },
  'A4-E5': { id: 'A4-E5', low: noteToMidi('A4'), high: noteToMidi('E5'), label: 'A4–E5 (dây La)' },
  'E5-B5': { id: 'E5-B5', low: noteToMidi('E5'), high: noteToMidi('B5'), label: 'E5–B5 (dây Mi)' },
}

export const REGISTER_ORDER: readonly RegisterId[] = ['G3-D4', 'D4-A4', 'A4-E5', 'E5-B5']

/** Equal-tempered frequency bounds [low, high] of a MIDI range. */
export function rangeHz(range: MidiRange, a4Hz: number = DEFAULT_A4_HZ): [number, number] {
  return [midiToHz(range.low, a4Hz), midiToHz(range.high, a4Hz)]
}

export function isInRange(midi: number, range: MidiRange): boolean {
  return midi >= range.low && midi <= range.high
}
