import { describe, expect, it } from 'vitest'
import { loginInput } from './auth.js'

// The first error's path and message, e.g. { path: ['pin'], message: '...' }.
function firstIssue(result: ReturnType<typeof loginInput.safeParse>) {
  const issue = result.error?.issues[0]
  return { path: issue?.path, message: issue?.message }
}

describe('loginInput', () => {
  // Example to copy: accepted, and the leading zero survives (the reason a PIN is a string).
  it('accepts "0420" and keeps the leading zero', () => {
    const result = loginInput.safeParse({ pin: '0420' })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ pin: '0420' })
  })

  // Example to copy: rejected, checking WHERE (path) and WHAT (message).
  it('rejects a 3-digit PIN', () => {
    const result = loginInput.safeParse({ pin: '420' })

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'PIN must be 4 digits' })
  })

  // --- your turn: copy each message from auth.ts ---
  it('rejects a 5-digit PIN', () => {
    const result = loginInput.safeParse({ pin: '12345' })

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'PIN must be 4 digits' })
  })
  it('rejects letters ("12ab")', () => {
    const result = loginInput.safeParse({ pin: '12ab' })

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'PIN must be 4 digits' })
  })
  it('rejects a PIN sent as a number (1234)', () => {
    const result = loginInput.safeParse({ pin: 1234 })

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'Enter your PIN' })
  })
  it('rejects a missing PIN', () => {
    const result = loginInput.safeParse({})

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'Enter your PIN' })
  })
  it('rejects a PIN with a space (" 1234")', () => {
    const result = loginInput.safeParse({ pin: ' 1234' })

    expect(firstIssue(result)).toEqual({ path: ['pin'], message: 'PIN must be 4 digits' })
  }) // your decision: no trimming on a PIN pad
  it('drops userId and role (no logging in "as" someone)', () => {
    const result = loginInput.safeParse({ pin: '1234', userId: 42, role: 'admin' })

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ pin: '1234' })
  })
})
