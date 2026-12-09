const CENTS_PER_DENAR = 100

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
