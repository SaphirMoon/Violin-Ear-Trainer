import { describe, expect, it } from 'vitest'
import { REGISTERS, REGISTER_ORDER, VIOLIN_RANGE, isInRange, rangeHz } from './ranges'

describe('VIOLIN_RANGE', () => {
  it('spans G3 to E7', () => {
    expect(VIOLIN_RANGE).toEqual({ low: 55, high: 100 })
    const [low, high] = rangeHz(VIOLIN_RANGE)
    expect(low).toBeCloseTo(196.0, 1)
    expect(high).toBeCloseTo(2637.02, 2)
  })
})

describe('REGISTERS', () => {
  it('defines the four assessment registers (FR-AS-03)', () => {
    expect(REGISTER_ORDER.map((id) => [REGISTERS[id].low, REGISTERS[id].high])).toEqual([
      [55, 62],
      [62, 69],
      [69, 76],
      [76, 83],
    ])
    for (const id of REGISTER_ORDER) expect(REGISTERS[id].id).toBe(id)
  })

  it('converts to frequencies with the configured A4', () => {
    const [low, high] = rangeHz(REGISTERS['A4-E5'], 442)
    expect(low).toBe(442)
    expect(high).toBeCloseTo(662.25, 2)
  })

  it('all registers lie inside the violin range', () => {
    for (const id of REGISTER_ORDER) {
      expect(isInRange(REGISTERS[id].low, VIOLIN_RANGE)).toBe(true)
      expect(isInRange(REGISTERS[id].high, VIOLIN_RANGE)).toBe(true)
    }
    expect(isInRange(54, VIOLIN_RANGE)).toBe(false)
    expect(isInRange(101, VIOLIN_RANGE)).toBe(false)
  })
})
