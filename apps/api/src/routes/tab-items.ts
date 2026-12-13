import type { FastifyPluginAsync } from 'fastify'
import { and, asc, eq, inArray } from 'drizzle-orm'
import { addItemsInput, updateTabItemInput } from '@barpos/shared'
import { requireUser } from '../current-user.js'
import type { Db } from '../db/client.js'
import { items, tabItems, tabs } from '../db/schema/index.js'
import { parseBody, parseId, sendIssues } from '../http.js'

// One line on a tab, as the terminal shows it. tab_items has no name (only itemId), so every
// query that returns lines joins `items` for it:
//   db.select(tabItemLine).from(tabItems).innerJoin(items, eq(items.id, tabItems.itemId))
export const tabItemLine = {
  id: tabItems.id,
  itemId: tabItems.itemId,
  name: items.name,
  price: tabItems.price,
  person: tabItems.person,
  note: tabItems.note,
  sentAt: tabItems.sentAt,
}

/** The tab with this id in this venue (only what the rules need), or undefined. */
export async function findTab(db: Db, tabId: number, venueId: number) {
  const [tab] = await db
    .select({ id: tabs.id, people: tabs.people, closedAt: tabs.closedAt })
    .from(tabs)
    .where(and(eq(tabs.id, tabId), eq(tabs.venueId, venueId)))
  return tab
}

/** The message for "person 4 on a tab for 3", the same for adding and editing. */
export const tooManyPeople = (people: number) =>
  `This tab has only ${people} ${people === 1 ? 'person' : 'people'}`

export const tabItemsRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', requireUser)

  //   400 ['items', i, 'itemId'] 'Pick an item from the menu'  not on THIS venue's menu
  //   400 ['items', i, 'person'] tooManyPeople(tab.people)      person > tab.people
  //   all or nothing: one bad line → nothing is saved
  //   each line becomes `quantity` rows, price from the menu, createdBy = the waiter
  //   201 with the new lines, shaped like tabItemLine, oldest first
  app.post('/tabs/:id/items', async (request, reply) => {
    const { id } = request.params as { id: string }
    const tabId = parseId(id)
    if (tabId === undefined) return reply.code(404).send({ error: 'Tab not found' })
    const user = request.user!

    const tab = await findTab(app.db, tabId, user.venueId)
    if (!tab) return reply.code(404).send({ error: 'Tab not found' })
    if (tab.closedAt) return reply.code(409).send({ error: 'This tab is closed' })

    const input = parseBody(addItemsInput, request.body, reply)
    if (!input) return

    // ONE query for every item in the order (not one per line), only from this venue's menu.
    // An id from another venue simply isn't found, exactly like an id that doesn't exist.
    const ids = input.items.map((line) => line.itemId)
    const menuRows = await app.db
      .select({ id: items.id, price: items.price })
      .from(items)
      .where(and(inArray(items.id, ids), eq(items.venueId, user.venueId)))
    const prices = new Map(menuRows.map((row) => [row.id, row.price]))

    // Check EVERY line before writing anything: the first bad line stops the request,
    // so nothing has been saved yet (all or nothing, without a transaction).
    for (const [i, line] of input.items.entries()) {
      if (!prices.has(line.itemId)) {
        return sendIssues(reply, [
          { path: ['items', i, 'itemId'], message: 'Pick an item from the menu' },
        ])
      }
      if (line.person !== undefined && line.person > tab.people) {
        return sendIssues(reply, [
          { path: ['items', i, 'person'], message: tooManyPeople(tab.people) },
        ])
      }
    }

    // One row per unit: "2 × Espresso" is two rows, so each can later be moved, split or
    // voided on its own. The price comes from the menu, never from the request.
    const rows = input.items.flatMap((line) =>
      Array.from({ length: line.quantity }, () => ({
        tabId: tab.id,
        itemId: line.itemId,
        price: prices.get(line.itemId)!, // checked in the loop above
        person: line.person ?? null,
        note: line.note ?? null,
        createdBy: user.id,
      })),
    )

    // A single INSERT with many rows is one statement: Postgres saves all of them or none.
    const inserted = await app.db.insert(tabItems).values(rows).returning({ id: tabItems.id })

    // returning() only sees tab_items, but the terminal needs the item's name: select the
    // new lines again with the join, in the same shape as GET /api/tabs/:id.
    const lines = await app.db
      .select(tabItemLine)
      .from(tabItems)
      .innerJoin(items, eq(items.id, tabItems.itemId))
      .where(
        inArray(
          tabItems.id,
          inserted.map((row) => row.id),
        ),
      )
      .orderBy(asc(tabItems.id))

    return reply.code(201).send(lines)
  })

  // Change who an unsent line is for, or its note. Body: updateTabItemInput.
  // Sent lines are already on a printed ticket, so they can't change (later: void + re-add).
  app.patch('/tabs/:id/items/:lineId', async (request, reply) => {
    const { id, lineId } = request.params as { id: string; lineId: string }
    const tabId = parseId(id)
    const tabItemId = parseId(lineId)
    const user = request.user!

    const tab = tabId === undefined ? undefined : await findTab(app.db, tabId, user.venueId)
    if (!tab) return reply.code(404).send({ error: 'Tab not found' })

    const input = parseBody(updateTabItemInput, request.body, reply)
    if (!input) return

    if (tab.closedAt) return reply.code(409).send({ error: 'This tab is closed' })

    const [line] =
      tabItemId === undefined
        ? []
        : await app.db
            .select({ sentAt: tabItems.sentAt, voidedAt: tabItems.voidedAt })
            .from(tabItems)
            .where(and(eq(tabItems.id, tabItemId), eq(tabItems.tabId, tab.id)))
    if (!line) return reply.code(404).send({ error: 'Item not found' })
    if (line.voidedAt) return reply.code(409).send({ error: 'This item was voided' })
    if (line.sentAt) return reply.code(409).send({ error: "Sent items can't be changed" })

    if (input.person != null && input.person > tab.people) {
      return sendIssues(reply, [{ path: ['person'], message: tooManyPeople(tab.people) }])
    }

    // Only the fields that were sent: leaving one out keeps it as it is.
    await app.db
      .update(tabItems)
      .set({
        ...(input.person !== undefined && { person: input.person }),
        ...(input.note !== undefined && { note: input.note }),
      })
      .where(eq(tabItems.id, tabItemId!))

    const [updated] = await app.db
      .select(tabItemLine)
      .from(tabItems)
      .innerJoin(items, eq(items.id, tabItems.itemId))
      .where(eq(tabItems.id, tabItemId!))
    return updated
  })
}
