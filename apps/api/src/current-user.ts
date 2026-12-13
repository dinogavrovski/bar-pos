import type { FastifyReply, FastifyRequest } from 'fastify'
import { eq } from 'drizzle-orm'
import { users } from './db/schema/index.js'

export type CurrentUser = {
  id: number
  name: string
  role: 'admin' | 'normal'
  venueId: number
}

// Tell TypeScript about the fields buildApp adds to Fastify.
declare module 'fastify' {
  interface FastifyRequest {
    user: CurrentUser | null
  }
}

// users.id is a Postgres `integer`: anything bigger would make the query fail (500), not 401.
const MAX_INT4 = 2_147_483_647

/**
 * FAKED until Phase 4 (see ROADMAP "Things I faked"): the terminal sends the chosen waiter's id
 * in an `x-user-id` header, and we trust it. Anyone can claim to be anyone.
 * Phase 4 replaces the header with a PIN login session; routes keep using `request.user`.
 *
 * Use as a preHandler: it answers 401 and stops the request if there's no valid user.
 */
export async function requireUser(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers['x-user-id']
  const id = typeof header === 'string' && /^\d+$/.test(header) ? Number(header) : NaN

  const [user] =
    Number.isSafeInteger(id) && id <= MAX_INT4
      ? await request.server.db
          .select({ id: users.id, name: users.name, role: users.role, venueId: users.venueId })
          .from(users)
          .where(eq(users.id, id))
      : []

  if (!user) {
    return reply.code(401).send({ error: 'Pick who you are first' })
  }
  request.user = user
}
