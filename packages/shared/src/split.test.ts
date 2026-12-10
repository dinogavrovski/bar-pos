import { describe, expect, it } from 'vitest'
import { splitByPerson, splitEvenly, type SplitItem } from './split.js'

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

describe('splitByPerson', () => {
  // Items as the API would pass them: a full row with a name, so the generic keeps `name`.
  type Row = SplitItem & { name: string }

  const VOIDED = new Date('2026-12-10T20:00:00Z')

  // The example tab, in CENTS:
  //   Person 1: Skopsko 150 den
  //   Person 2: Espresso 80 den, Pasta 450 den
  //   Person 3: nothing
  //   Shared:   Wine 1,200 den
  const skopsko: Row = { name: 'Skopsko', price: 15000, person: 1, voidedAt: null }
  const espresso: Row = { name: 'Espresso', price: 8000, person: 2, voidedAt: null }
  const pasta: Row = { name: 'Pasta', price: 45000, person: 2, voidedAt: null }
  const wine: Row = { name: 'Wine', price: 120000, person: null, voidedAt: null }
  const tab = [skopsko, espresso, pasta, wine]

  const totals = (items: SplitItem[], people: number) =>
    splitByPerson(items, people).checks.map((check) => check.total)

  // --- the example ---
  it('splits the example tab into 550 / 930 / 400', () => {
    expect(totals(tab, 3)).toEqual([55000, 93000, 40000])
  })

  it("puts each person's own items on their check, and only theirs", () => {
    const { checks, shared } = splitByPerson(tab, 3)

    expect(checks.map((check) => check.items)).toEqual([[skopsko], [espresso, pasta], []])
    expect(shared).toEqual([wine])
    // The generic keeps the caller's fields, so the printer can use the name.
    expect(checks[1]!.items[1]!.name).toBe('Pasta')
  })

  it('gives every check the same shared share when it divides evenly (1,200 ÷ 3 = 400)', () => {
    const shares = splitByPerson(tab, 3).checks.map((check) => check.sharedShare)

    expect(shares).toEqual([40000, 40000, 40000])
  })

  // --- shared items ---
  it('spreads the spare denar of a shared 1,000 den over 3 people (person 1 gets it)', () => {
    const bottle: Row = { ...wine, price: 100000 }

    expect(totals([bottle], 3)).toEqual([33400, 33300, 33300])
  })

  it('adds up several shared items before splitting them', () => {
    const fries: Row = { name: 'Fries', price: 30000, person: null, voidedAt: null }

    // 1,200 + 300 = 1,500 shared ÷ 3 = 500 each
    expect(totals([wine, fries], 3)).toEqual([50000, 50000, 50000])
  })

  it('gives every check a shared share of 0 when nothing is shared', () => {
    const shares = splitByPerson([skopsko, espresso], 2).checks.map((c) => c.sharedShare)

    expect(shares).toEqual([0, 0])
  })

  // --- people with nothing ---
  it('gives a person who ordered nothing only their shared share', () => {
    const person3 = splitByPerson(tab, 3).checks[2]!

    expect(person3).toEqual({ person: 3, items: [], sharedShare: 40000, total: 40000 })
  })

  it('gives a person who ordered nothing a total of 0 when nothing is shared', () => {
    expect(totals([skopsko, espresso], 3)).toEqual([15000, 8000, 0])
  })

  it('returns one check per person, in order 1…people, even for people with no items', () => {
    const people = splitByPerson([skopsko], 4).checks.map((check) => check.person)

    expect(people).toEqual([1, 2, 3, 4])
  })

  // --- voided items ---
  it("ignores a voided item on a person's check", () => {
    const voidedPasta: Row = { ...pasta, voidedAt: VOIDED }
    const { checks } = splitByPerson([skopsko, espresso, voidedPasta, wine], 3)

    expect(checks[1]!.items).toEqual([espresso])
    expect(checks.map((check) => check.total)).toEqual([55000, 48000, 40000])
  })

  it('ignores a voided shared item', () => {
    const voidedWine: Row = { ...wine, voidedAt: VOIDED }
    const { checks, shared } = splitByPerson([skopsko, espresso, pasta, voidedWine], 3)

    expect(shared).toEqual([])
    expect(checks.map((check) => check.total)).toEqual([15000, 53000, 0])
  })

  // --- empty tab ---
  it('returns a zero check for every person when the tab has no items', () => {
    expect(splitByPerson([], 2)).toEqual({
      checks: [
        { person: 1, items: [], sharedShare: 0, total: 0 },
        { person: 2, items: [], sharedShare: 0, total: 0 },
      ],
      shared: [],
    })
  })

  it('returns a zero check for every person when every item is voided', () => {
    const allVoided = tab.map((item) => ({ ...item, voidedAt: VOIDED }))

    expect(totals(allVoided, 3)).toEqual([0, 0, 0])
  })

  // --- programmer bugs: throw ---
  it('throws on an item for person 5 on a 3-person tab', () => {
    expect(() => splitByPerson([{ ...skopsko, person: 5 }], 3)).toThrow(
      'item is for person 5, but the tab has 3 people',
    )
  })

  it('throws on an item for person 0', () => {
    expect(() => splitByPerson([{ ...skopsko, person: 0 }], 3)).toThrow(
      'item is for person 0, but the tab has 3 people',
    )
  })

  // people itself (0, 2.5, NaN) is checked by splitEvenly; this proves it reaches it.
  it('throws on 0 people', () => {
    expect(() => splitByPerson(tab, 0)).toThrow('people must be >= 1, got 0')
  })

  // --- the rule behind every case above ---
  it('the check totals always add up to the total of the non-voided items', () => {
    // A fixed pseudo-random sequence, so a failure is the same on every run.
    let seed = 1
    const next = (max: number) => {
      seed = (seed * 48271) % 2147483647
      return seed % max
    }

    for (let round = 0; round < 500; round++) {
      const people = 1 + next(8)
      const items: SplitItem[] = Array.from({ length: next(15) }, () => ({
        price: 100 + next(100000), // 1 den to ~1,000 den, any cents
        person: next(3) === 0 ? null : 1 + next(people),
        voidedAt: next(5) === 0 ? VOIDED : null,
      }))
      const liveTotal = items
        .filter((item) => item.voidedAt === null)
        .reduce((sum, item) => sum + item.price, 0)

      const { checks } = splitByPerson(items, people)

      expect(checks).toHaveLength(people)
      expect(checks.reduce((sum, check) => sum + check.total, 0)).toBe(liveTotal)
    }
  })
})
