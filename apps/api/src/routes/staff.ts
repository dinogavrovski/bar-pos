import type { FastifyPluginAsync } from 'fastify'
import { asc } from 'drizzle-orm'
import { users } from '../db/schema/index.js'

export const staffRoutes: FastifyPluginAsync = async (app) => {
  // FAKED until Phase 4: the "Who are you?" picker lists every waiter.
  // Select the columns by name, so the PIN can never leak into the response.
  app.get('/staff', async () => {
    return app.db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .orderBy(asc(users.name))
  })
}
