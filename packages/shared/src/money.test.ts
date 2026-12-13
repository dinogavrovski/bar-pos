import { describe, expect, it } from 'vitest'
import { formatDenars } from './money.js'

describe('formatDenars', () => {
  it('shows whole denars without cents', () => {
    expect(formatDenars(25000)).toBe('250 ден')
    expect(formatDenars(0)).toBe('0 ден')
  })

  it('puts a dot between thousands', () => {
    expect(formatDenars(123400)).toBe('1.234 ден')
    expect(formatDenars(1234567800)).toBe('12.345.678 ден')
  })

  it('shows cents after a comma, always two digits', () => {
    expect(formatDenars(123450)).toBe('1.234,50 ден')
    expect(formatDenars(11205)).toBe('112,05 ден')
    expect(formatDenars(1)).toBe('0,01 ден')
  })

  it('keeps the minus sign for negative amounts', () => {
    expect(formatDenars(-150050)).toBe('-1.500,50 ден')
  })

  it('throws on anything that is not whole cents', () => {
    expect(() => formatDenars(10.5)).toThrow('cents must be a whole number')
    expect(() => formatDenars(Number.NaN)).toThrow('cents must be a whole number')
  })
})
