import type { FastifyReply } from 'fastify'
import type { z } from '@barpos/shared'

// The one shape every validation error has, so the terminal can show each message
// under its field: { error: 'Invalid request', issues: [{ path: ['name'], message: '...' }] }
export type ValidationError = {
  error: string
  issues: { path: PropertyKey[]; message: string }[]
}

/**
 * Checks `body` with a shared Zod schema.
 * Valid: returns the parsed data (trimmed, defaults filled in, unknown fields dropped).
 * Invalid: sends 400 with the issues and returns undefined, so the handler just `return`s.
 */
export function parseBody<S extends z.ZodType>(
  schema: S,
  body: unknown,
  reply: FastifyReply,
): z.infer<S> | undefined {
  const result = schema.safeParse(body)
  if (result.success) return result.data

  sendIssues(
    reply,
    result.error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
  )
  return undefined
}

/**
 * Sends a 400 in the same shape as a Zod failure, for rules only the API can check
 * (they need the database), e.g. sendIssues(reply, [{ path: ['items', 0, 'person'], message }]).
 */
export function sendIssues(reply: FastifyReply, issues: ValidationError['issues']) {
  const payload: ValidationError = { error: 'Invalid request', issues }
  return reply.code(400).send(payload)
}

// Our ids are Postgres `integer`s: anything bigger would make a query fail (500).
const MAX_INT4 = 2_147_483_647

/**
 * An id from the URL or a header ("42") as a number, or undefined if it can't be one of our ids
 * ("abc", "1.5", "-3", "99999999999"). Callers answer 404 (or 401) for undefined, never 500.
 */
export function parseId(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return undefined
  const id = Number(value)
  return id >= 1 && id <= MAX_INT4 ? id : undefined
}
