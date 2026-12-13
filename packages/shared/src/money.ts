// Money is integer cents everywhere (denars × 100). This turns cents into what the waiter
// reads, Macedonian style: a dot between thousands, a comma before the cents, "ден" after.
// Whole denars hide the cents (most prices): 25000 -> "250 ден", 123450 -> "1.234,50 ден".
export function formatDenars(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new Error(`cents must be a whole number, got ${cents}`)

  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  const denars = Math.floor(abs / 100)
  const rest = abs % 100

  const withDots = String(denars).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const decimals = rest === 0 ? '' : `,${String(rest).padStart(2, '0')}`
  return `${sign}${withDots}${decimals} ден`
}
