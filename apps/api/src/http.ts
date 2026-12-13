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

  const payload: ValidationError = {
    error: 'Invalid request',
    issues: result.error.issues.map((issue) => ({ path: issue.path, message: issue.message })),
  }
  void reply.code(400).send(payload)
  return undefined
}
