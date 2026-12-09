import { describe, expect, it } from 'vitest'
import { splitEvenly } from './split.js'

// Everything is in CENTS: 100000 = 1,000 den.

const sum = (parts: number[]) => parts.reduce((a, b) => a + b, 0)

describe('splitEvenly', () => {
  // --- the hand-worked cases ---
  it('splits 1,000 den three ways: 334 / 333 / 333', () => {
    expect(splitEvenly(100000, 3)).toEqual([33400, 33300, 33300])
  })

  it('splits 1,000 den four ways with no leftover', () => {
    expect(splitEvenly(100000, 4)).toEqual([25000, 25000, 25000, 25000])
  })

  it('splits 10 den three ways: 4 / 3 / 3', () => {
    expect(splitEvenly(1000, 3)).toEqual([400, 300, 300])
  })

  it('spreads 2 leftover denars over the first two people', () => {
    expect(splitEvenly(100200, 4)).toEqual([25100, 25100, 25000, 25000])
  })

  // --- edges ---
  it('gives everything to one person', () => {
    expect(splitEvenly(100000, 1)).toEqual([100000])
  })

  it('splits 0 den into zeros', () => {
    expect(splitEvenly(0, 3)).toEqual([0, 0, 0])
  })

  it('gives 0 den to people past the number of denars (2 den, 3 people)', () => {
    expect(splitEvenly(200, 3)).toEqual([100, 100, 0])
  })

  // --- leftover cents: all go to person 1 ---
  it('gives the 50 leftover cents of 1,000.50 den to person 1', () => {
    expect(splitEvenly(100050, 3)).toEqual([33450, 33300, 33300])
  })

  it('gives the 99 leftover cents of 1,000.99 den to person 1', () => {
    expect(splitEvenly(100099, 2)).toEqual([50099, 50000])
  })

  it('worst case: person 1 pays 1 den + 99 cents more (1,001.99 den ÷ 2)', () => {
    expect(splitEvenly(100199, 2)).toEqual([50199, 50000])
  })

  // --- the rule behind every case above ---
  it('always sums to the total, and nobody pays more than 1.99 den above anyone else', () => {
    for (let total = 0; total <= 2000; total += 1) {
      for (let people = 1; people <= 10; people++) {
        const parts = splitEvenly(total, people)

        expect(parts).toHaveLength(people)
        expect(sum(parts)).toBe(total)
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(199)
      }
    }
  })

  // --- programmer bugs: throw ---
  it('throws on 0 people', () => {
    expect(() => splitEvenly(100000, 0)).toThrow('people must be >= 1, got 0')
  })

  it('throws on a negative total', () => {
    expect(() => splitEvenly(-1, 3)).toThrow('total must be >= 0, got -1')
  })

  it('throws on a decimal total', () => {
    expect(() => splitEvenly(1000.5, 2)).toThrow(
      'total must be a whole number of cents, got 1000.5',
    )
  })

  it('throws on a decimal number of people', () => {
    expect(() => splitEvenly(100000, 2.5)).toThrow('people must be a whole number, got 2.5')
  })

  it('throws on NaN', () => {
    expect(() => splitEvenly(NaN, 3)).toThrow('total must be a whole number of cents, got NaN')
  })
})
