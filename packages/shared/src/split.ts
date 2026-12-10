const CENTS_PER_DENAR = 100

// One tab_items row, with only the fields the money math needs. Prices in cents.
// person null = shared item; voidedAt null = not voided.
export type SplitItem = {
  person: number | null
  price: number
  voidedAt: Date | null
}

// One printed check: what one person hands over. Amounts in cents.
// T is whatever item type the caller passes in (e.g. a full row with the item's name),
// so the printer gets the names back without this file knowing about them.
export type SplitCheck<T extends SplitItem = SplitItem> = {
  person: number // 1…people
  items: T[] // this person's own items, voided ones left out
  sharedShare: number // this person's part of the shared items (from splitEvenly)
  total: number // sum of `items` prices + sharedShare
}

// What splitByPerson returns: one check per person, plus the shared items once,
// so each check can print "Wine (shared 1/3)" without repeating the list.
export type SplitByPersonResult<T extends SplitItem = SplitItem> = {
  checks: SplitCheck<T>[] // in order: checks[0] is person 1
  shared: T[] // the shared items, voided ones left out
}

// Splits a tab total evenly between `people`. Cents in, cents out.
// The whole denars are split evenly; spare denars go 1 each to the first people,
// and any leftover cents (0–99, e.g. after a discount) all go to person 1,
// so everyone else pays a round number: 1,000.50 den ÷ 3 = 334.50 / 333 / 333.
// The parts always add up to `total` exactly.
export function splitEvenly(total: number, people: number): number[] {
  if (!Number.isInteger(total)) {
    throw new Error(`total must be a whole number of cents, got ${total}`)
  }
  if (!Number.isInteger(people)) {
    throw new Error(`people must be a whole number, got ${people}`)
  }
  if (total < 0) {
    throw new Error(`total must be >= 0, got ${total}`)
  }
  if (people < 1) {
    throw new Error(`people must be >= 1, got ${people}`)
  }

  const leftoverCents = total % CENTS_PER_DENAR
  const wholeDenarCents = total - leftoverCents
  const baseShare = Math.floor(wholeDenarCents / (people * CENTS_PER_DENAR)) * CENTS_PER_DENAR
  const spareDenarCents = wholeDenarCents - baseShare * people
  const spareDenars = spareDenarCents / CENTS_PER_DENAR

  const amounts: number[] = Array(people).fill(baseShare)
  for (let i = 0; i < spareDenars; i++) {
    amounts[i]! += CENTS_PER_DENAR
  }
  amounts[0]! += leftoverCents
  return amounts
}

// Splits a tab into one check per person: each person pays their own items plus an even
// share (splitEvenly) of the shared items, the ones with no person. Voided items are ignored.
// The check totals always add up to the total of the non-voided items.
export function splitByPerson<T extends SplitItem>(
  items: T[],
  people: number,
): SplitByPersonResult<T> {
  const live = items.filter((item) => item.voidedAt === null)
  const shared = live.filter((item) => item.person === null)
  const sharedTotal = shared.reduce((sum, item) => sum + item.price, 0)

  // splitEvenly also checks `people` (a whole number >= 1), so a bad `people` throws here.
  const sharedShares = splitEvenly(sharedTotal, people)

  const checks: SplitCheck<T>[] = sharedShares.map((sharedShare, i) => ({
    person: i + 1,
    items: [],
    sharedShare,
    total: sharedShare,
  }))

  for (const item of live) {
    if (item.person === null) continue
    if (!Number.isInteger(item.person) || item.person < 1 || item.person > people) {
      throw new Error(`item is for person ${item.person}, but the tab has ${people} people`)
    }
    const check = checks[item.person - 1]!
    check.items.push(item)
    check.total += item.price
  }

  return { checks, shared }
}
