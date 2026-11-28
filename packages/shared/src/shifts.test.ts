import { describe, expect, it } from 'vitest'
import {
  closeShiftInput,
  MAX_COUNTED_CASH_DEN,
  MAX_STARTING_CASH_DEN,
  openShiftInput,
} from './shifts.js'

// Amounts are in CENTS: 500000 = 5000 den.

// The first error's path and message, e.g. { path: ['startingCash'], message: '...' }.
function firstIssue(result: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  const issue = result.error?.issues[0]
  return { path: issue?.path, message: issue?.message }
}

describe('openShiftInput', () => {
  // Example to copy: accepted.
  it('accepts a normal starting cash', () => {
    const result = openShiftInput.safeParse({ startingCash: 500000 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ startingCash: 500000 })
  })

  // Example to copy: rejected, checking WHERE (path) and WHAT (message).
  it('rejects a negative starting cash', () => {
    const result = openShiftInput.safeParse({ startingCash: -1 })

    expect(firstIssue(result)).toEqual({
      path: ['startingCash'],
      message: "Starting cash can't be negative",
    })
  })

  // --- your turn: copy each message from shifts.ts, use the constants for the edges ---
  it('accepts 0 (an empty drawer)', () => {
    const result = openShiftInput.safeParse({ startingCash: 0 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ startingCash: 0 })
  })
  it('rejects a missing starting cash', () => {
    const result = openShiftInput.safeParse({})

    expect(firstIssue(result)).toEqual({
      path: ['startingCash'],
      message: 'Enter the starting cash',
    })
  })
  it('rejects a decimal', () => {
    const result = openShiftInput.safeParse({ startingCash: 1.5 })

    expect(firstIssue(result)).toEqual({
      path: ['startingCash'],
      message: 'Starting cash must be a whole number',
    })
  })
  it('accepts exactly MAX_STARTING_CASH_DEN * 100', () => {
    const result = openShiftInput.safeParse({ startingCash: MAX_STARTING_CASH_DEN * 100 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ startingCash: MAX_STARTING_CASH_DEN * 100 })
  })
  it('rejects one cent over the max', () => {
    const result = openShiftInput.safeParse({ startingCash: MAX_STARTING_CASH_DEN * 100 + 1 })

    expect(firstIssue(result)).toEqual({
      path: ['startingCash'],
      message: `Starting cash must be at most ${MAX_STARTING_CASH_DEN} den`,
    })
  })
  it('drops openedBy, openedAt and venueId', () => {
    const result = openShiftInput.safeParse({
      startingCash: 500000,
      openedBy: 1,
      openedAt: '2026-11-28T08:00:00Z',
      venueId: 2,
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ startingCash: 500000 })
  })
})

describe('closeShiftInput', () => {
  it('accepts a normal counted cash', () => {
    const result = closeShiftInput.safeParse({ countedCash: 500000 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ countedCash: 500000 })
  })
  it('accepts 0 (an all-card shift)', () => {
    const result = closeShiftInput.safeParse({ countedCash: 0 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ countedCash: 0 })
  })
  it('rejects a negative counted cash', () => {
    const result = closeShiftInput.safeParse({ countedCash: -1 })

    expect(firstIssue(result)).toEqual({
      path: ['countedCash'],
      message: "Counted cash can't be negative",
    })
  })
  it('rejects a decimal', () => {
    const result = closeShiftInput.safeParse({ countedCash: 1.5 })

    expect(firstIssue(result)).toEqual({
      path: ['countedCash'],
      message: 'Counted cash must be a whole number',
    })
  })
  it('accepts exactly MAX_COUNTED_CASH_DEN * 100', () => {
    const result = closeShiftInput.safeParse({ countedCash: MAX_COUNTED_CASH_DEN * 100 })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ countedCash: MAX_COUNTED_CASH_DEN * 100 })
  })
  it('rejects one cent over the max', () => {
    const result = closeShiftInput.safeParse({ countedCash: MAX_COUNTED_CASH_DEN * 100 + 1 })

    expect(firstIssue(result)).toEqual({
      path: ['countedCash'],
      message: `Counted cash must be at most ${MAX_COUNTED_CASH_DEN} den`,
    })
  })
  it('drops closedBy and closedAt', () => {
    const result = closeShiftInput.safeParse({
      countedCash: 500000,
      closedBy: 1,
      closedAt: '2026-11-28T16:30:00Z',
    })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ countedCash: 500000 })
  })
})
