import { describe, expect, it } from 'vitest'
import {
  DEFAULT_UNLOCKED_KEYS,
  KEYS,
  KEY_ORDER,
  cadence,
  degreeOfMidi,
  degreeSpelling,
  degreeToMidi,
  scaleSpellings,
  spellInKey,
  tonicMidi,
  type KeyId,
} from './keys'
import { formatNote, noteToMidi, pitchClass } from './notes'

const scaleText = (key: KeyId) =>
  scaleSpellings(key)
    .map((s) => formatNote(s))
    .join(' ')

describe('scale spelling', () => {
  it('spells every curriculum key with the right accidentals', () => {
    expect(scaleText('G')).toBe('G A B C D E F♯')
    expect(scaleText('D')).toBe('D E F♯ G A B C♯')
    expect(scaleText('A')).toBe('A B C♯ D E F♯ G♯')
    expect(scaleText('C')).toBe('C D E F G A B')
    expect(scaleText('F')).toBe('F G A B♭ C D E')
    expect(scaleText('Bb')).toBe('B♭ C D E♭ F G A')
  })

  it('accepts a key object as well as an id', () => {
    expect(degreeSpelling(KEYS.F, 4)).toEqual({ letter: 'B', accidental: -1 })
  })
})

describe('key lists', () => {
  it('follows the violin curriculum order', () => {
    expect(KEY_ORDER).toEqual(['G', 'D', 'A', 'C', 'F', 'Bb'])
    expect(DEFAULT_UNLOCKED_KEYS).toEqual(['G', 'D', 'A'])
    for (const id of KEY_ORDER) expect(KEYS[id].id).toBe(id)
  })
})

describe('degree ↔ MIDI', () => {
  it('places tonics in scientific octaves', () => {
    expect(tonicMidi('G', 3)).toBe(55)
    expect(tonicMidi('Bb', 3)).toBe(58)
  })

  it('maps degrees to MIDI from a tonic', () => {
    expect(degreeToMidi(1, 55)).toBe(55)
    expect(degreeToMidi(5, 55)).toBe(62) // D4
    expect(degreeToMidi(7, 55)).toBe(66) // F♯4
  })

  it('finds the degree of diatonic notes only', () => {
    expect(degreeOfMidi('G', 66)).toBe(7)
    expect(degreeOfMidi('G', 79)).toBe(1)
    expect(degreeOfMidi('G', 65)).toBeNull() // F natural
    expect(degreeOfMidi('Bb', 63)).toBe(4) // E♭
  })

  it('round-trips every degree in every key', () => {
    for (const id of KEY_ORDER) {
      const tonic = tonicMidi(id, 4)
      for (let degree = 1 as 1 | 2 | 3 | 4 | 5 | 6 | 7; degree <= 7; degree++) {
        expect(degreeOfMidi(id, degreeToMidi(degree, tonic))).toBe(degree)
      }
    }
  })
})

describe('spellInKey', () => {
  it('uses the key signature', () => {
    expect(spellInKey('F', 70)).toEqual({ letter: 'B', accidental: -1, octave: 4 })
    expect(spellInKey('D', 61)).toEqual({ letter: 'C', accidental: 1, octave: 4 })
    expect(spellInKey('G', 65)).toBeNull()
  })

  it('round-trips to the same MIDI note', () => {
    for (const id of KEY_ORDER) {
      const diatonic = Array.from({ length: 34 }, (_, i) => 55 + i).filter(
        (m) => spellInKey(id, m) !== null,
      )
      expect(diatonic.length).toBeGreaterThan(0)
      expect(diatonic.map((m) => noteToMidi(spellInKey(id, m)!))).toEqual(diatonic)
    }
  })
})

describe('cadence', () => {
  const pcs = (chord: readonly number[]) => new Set(chord.map(pitchClass))

  it('builds I–IV–V–I in G major', () => {
    const chords = cadence(tonicMidi('G', 4))
    expect(chords).toHaveLength(4)
    const g = noteToMidi('G4') % 12
    const b = noteToMidi('B4') % 12
    const c = noteToMidi('C4') % 12
    const d = noteToMidi('D4') % 12
    const e = noteToMidi('E4') % 12
    const fSharp = noteToMidi('F#4') % 12
    const a = noteToMidi('A4') % 12
    expect(pcs(chords[0]!)).toEqual(new Set([g, b, d]))
    expect(pcs(chords[1]!)).toEqual(new Set([c, e, g]))
    expect(pcs(chords[2]!)).toEqual(new Set([d, fSharp, a]))
    expect(chords[3]).toEqual(chords[0])
  })

  it('puts the chord root in the bass, below the upper voices', () => {
    const tonic = tonicMidi('D', 4)
    const [i, iv, v] = cadence(tonic)
    expect(i![0]).toBe(tonic - 12)
    expect(iv![0]).toBe(tonic - 7)
    expect(v![0]).toBe(tonic - 5)
    for (const chord of cadence(tonic)) {
      expect([...chord].sort((x, y) => x - y)).toEqual(chord)
    }
  })
})
