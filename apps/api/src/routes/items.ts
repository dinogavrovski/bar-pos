import type { FastifyPluginAsync } from 'fastify'
import { asc, eq } from 'drizzle-orm'
import { requireUser } from '../current-user.js'
import { items } from '../db/schema/index.js'

export const itemsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireUser)

  // The venue's whole menu (about 300 rows, a few KB). The terminal loads it once and
  // filters by category and search in the browser, so typing never waits for the network.
  app.get('/items', async (request) => {
    const user = request.user!
    return app.db
      .select({
        id: items.id,
        name: items.name,
        description: items.description,
        category: items.category,
        station: items.station,
        price: items.price,
      })
      .from(items)
      .where(eq(items.venueId, user.venueId))
      .orderBy(asc(items.category), asc(items.name))
  })
}
