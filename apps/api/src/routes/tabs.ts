import type { FastifyPluginAsync } from 'fastify'
import { requireUser } from '../current-user.js'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { tabs } from '../db/schema/index.js'
import { parseBody } from '../http.js'
import { openTabInput } from '@barpos/shared'

const tabSummary = { id: tabs.id, name: tabs.name, people: tabs.people, openedAt: tabs.openedAt }

export const tabsRoutes: FastifyPluginAsync = async (app) => {
  // Every route in this plugin needs a waiter: no valid x-user-id → 401 before the handler runs.
  // After this hook, `request.user!` is safe inside the handlers.
  app.addHook('preHandler', requireUser)

  //The current waiter's open tabs, newest first.
  app.get('/tabs', async (request) => {
    const user = request.user!
    return app.db
      .select(tabSummary)
      .from(tabs)
      .where(and(eq(tabs.openedBy, user.id), isNull(tabs.closedAt), eq(tabs.venueId, user.venueId)))
      .orderBy(desc(tabs.openedAt))
  })

  //Open a tab. Body: openTabInput from '@barpos/shared'.
  app.post('/tabs', async (request, reply) => {
    const input = parseBody(openTabInput, request.body, reply)
    if (!input) return

    const user = request.user!
    const [tab] = await app.db
      .insert(tabs)
      .values({
        name: input.name,
        people: input.people,
        venueId: user.venueId,
        openedBy: user.id,
      })
      .returning(tabSummary)
    return reply.code(201).send(tab)
  })
}
