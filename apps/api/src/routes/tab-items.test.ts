import { afterAll, describe, expect, it } from 'vitest'
import { asc, eq } from 'drizzle-orm'
import { pool } from '../db/client.js'
import { buildApp } from '../app.js'
import { items, tabItems, tabs } from '../db/schema/index.js'
import { inRollback, seedBasics, type TestDb } from '../test/db.js'
import { seedOtherVenue } from '../test/other-venue.js'

afterAll(async () => {
  await pool.end()
})

const as = (userId: number) => ({ 'x-user-id': String(userId) })

// Every row on a tab, oldest first: what the DB really holds after a request.
const rowsOn = (db: TestDb, tabId: number) =>
  db.select().from(tabItems).where(eq(tabItems.tabId, tabId)).orderBy(asc(tabItems.id))

describe('POST /api/tabs/:id/items', () => {
  it('adds each unit as its own row, priced from the menu, and returns the new lines', async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: espresso.id, quantity: 2, person: 2, note: ' no sugar ' }] },
      })

      expect(res.statusCode).toBe(201)
      const rows = await rowsOn(db, tab.id)
      expect(rows).toHaveLength(2)
      for (const row of rows) {
        expect(row).toMatchObject({
          itemId: espresso.id,
          price: 8000,
          person: 2,
          note: 'no sugar',
          createdBy: ana.id,
          sentAt: null,
          voidedAt: null,
        })
      }
      // The response: the same rows, shaped like GET /api/tabs/:id lines (with the name).
      expect(res.json()).toEqual(
        rows.map((row) => ({
          id: row.id,
          itemId: espresso.id,
          name: 'Espresso',
          price: 8000,
          person: 2,
          note: 'no sugar',
          sentAt: null,
        })),
      )
    })
  })

  it('adds several lines at once, a line without a person as shared (person null)', async () => {
    await inRollback(async (db) => {
      const { venue, ana, espresso, tab } = await seedBasics(db)
      const [burger] = await db
        .insert(items)
        .values({
          venueId: venue.id,
          name: 'Burger',
          category: 'Месо',
          station: 'kitchen',
          price: 45000,
        })
        .returning()
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: {
          items: [
            { itemId: espresso.id, quantity: 1, person: 1 },
            { itemId: burger!.id, quantity: 1 },
          ],
        },
      })

      expect(res.statusCode).toBe(201)
      const rows = await rowsOn(db, tab.id)
      expect(rows.map((r) => [r.itemId, r.person, r.price])).toEqual([
        [espresso.id, 1, 8000],
        [burger!.id, null, 45000],
      ])
    })
  })

  it('ignores a price in the body: the price always comes from the menu', async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: espresso.id, quantity: 1, price: 1 }] },
      })

      const [row] = await rowsOn(db, tab.id)
      expect(row?.price).toBe(8000)
    })
  })

  it("lets any waiter of the venue add to another waiter's tab (shared terminal)", async () => {
    await inRollback(async (db) => {
      const { bojan, espresso, tab } = await seedBasics(db) // the tab is Ana's
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(bojan.id),
        payload: { items: [{ itemId: espresso.id, quantity: 1 }] },
      })

      expect(res.statusCode).toBe(201)
      const [row] = await rowsOn(db, tab.id)
      expect(row?.createdBy).toBe(bojan.id)
    })
  })

  it('answers 404 for a tab that does not exist or is not a number', async () => {
    await inRollback(async (db) => {
      const { ana, espresso } = await seedBasics(db)
      const app = buildApp({ logger: false, db })
      const payload = { items: [{ itemId: espresso.id, quantity: 1 }] }

      for (const id of ['999999', 'abc', '99999999999']) {
        const res = await app.inject({
          method: 'POST',
          url: `/api/tabs/${id}/items`,
          headers: as(ana.id),
          payload,
        })
        expect(res.statusCode, `tab id ${id}`).toBe(404)
        expect(res.json()).toEqual({ error: 'Tab not found' })
      }
    })
  })

  it("answers 404 for another venue's tab and saves nothing", async () => {
    await inRollback(async (db) => {
      const { ana, espresso } = await seedBasics(db)
      const other = await seedOtherVenue(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${other.tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: espresso.id, quantity: 1 }] },
      })

      expect(res.statusCode).toBe(404)
      expect(await rowsOn(db, other.tab.id)).toEqual([])
    })
  })

  it('answers 409 for a closed tab and saves nothing', async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db)
      await db.update(tabs).set({ closedAt: new Date() }).where(eq(tabs.id, tab.id))
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: espresso.id, quantity: 1 }] },
      })

      expect(res.statusCode).toBe(409)
      expect(res.json()).toEqual({ error: 'This tab is closed' })
      expect(await rowsOn(db, tab.id)).toEqual([])
    })
  })

  it("rejects an item from another venue's menu, at that line's index, and saves nothing", async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db)
      const other = await seedOtherVenue(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: {
          items: [
            { itemId: espresso.id, quantity: 1 }, // fine
            { itemId: other.item.id, quantity: 1 }, // another venue's Rakija
          ],
        },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json()).toEqual({
        error: 'Invalid request',
        issues: [{ path: ['items', 1, 'itemId'], message: 'Pick an item from the menu' }],
      })
      // All or nothing: the fine first line wasn't saved either.
      expect(await rowsOn(db, tab.id)).toEqual([])
    })
  })

  it('rejects an item id that does not exist', async () => {
    await inRollback(async (db) => {
      const { ana, tab } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: 999999, quantity: 1 }] },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().issues).toEqual([
        { path: ['items', 0, 'itemId'], message: 'Pick an item from the menu' },
      ])
    })
  })

  it('rejects a person beyond the number of people on the tab, and saves nothing', async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db) // people: 3
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: {
          items: [
            { itemId: espresso.id, quantity: 1, person: 3 }, // the last person: fine
            { itemId: espresso.id, quantity: 1, person: 4 },
          ],
        },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().issues).toEqual([
        { path: ['items', 1, 'person'], message: 'This tab has only 3 people' },
      ])
      expect(await rowsOn(db, tab.id)).toEqual([])
    })
  })

  it('answers 400 with the Zod issues for a bad body', async () => {
    await inRollback(async (db) => {
      const { ana, espresso, tab } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        headers: as(ana.id),
        payload: { items: [{ itemId: espresso.id, quantity: 0 }] },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().issues).toEqual([
        { path: ['items', 0, 'quantity'], message: 'Quantity must be at least 1' },
      ])
    })
  })

  it('answers 401 without an x-user-id header', async () => {
    await inRollback(async (db) => {
      const { espresso, tab } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: `/api/tabs/${tab.id}/items`,
        payload: { items: [{ itemId: espresso.id, quantity: 1 }] },
      })

      expect(res.statusCode).toBe(401)
    })
  })
})

describe('PATCH /api/tabs/:id/items/:lineId', () => {
  // One unsent espresso on Ana's tab, plus the app.
  async function setup(db: TestDb) {
    const basics = await seedBasics(db)
    const [line] = await db
      .insert(tabItems)
      .values({
        tabId: basics.tab.id,
        itemId: basics.espresso.id,
        price: 8000,
        createdBy: basics.ana.id,
      })
      .returning()
    return { ...basics, line: line!, app: buildApp({ logger: false, db }) }
  }

  it('sets the person and a note, and returns the line', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, espresso, app } = await setup(db)

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { person: 2, note: 'no ice' },
      })

      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({
        id: line.id,
        itemId: espresso.id,
        name: 'Espresso',
        price: 8000,
        person: 2,
        note: 'no ice',
        sentAt: null,
      })
    })
  })

  it('keeps fields that are left out, and null clears one', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, app } = await setup(db)
      const patch = (payload: object) =>
        app.inject({
          method: 'PATCH',
          url: `/api/tabs/${tab.id}/items/${line.id}`,
          headers: as(ana.id),
          payload,
        })

      await patch({ person: 2, note: 'no ice' })
      expect((await patch({ note: 'extra hot' })).json()).toMatchObject({
        person: 2,
        note: 'extra hot',
      })
      expect((await patch({ person: null })).json()).toMatchObject({
        person: null,
        note: 'extra hot',
      })
      expect((await patch({ note: '' })).json()).toMatchObject({ person: null, note: null })
    })
  })

  it('rejects a person beyond the number of people on the tab', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, app } = await setup(db)

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { person: 4 },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().issues).toEqual([
        { path: ['person'], message: 'This tab has only 3 people' },
      ])
    })
  })

  it('refuses to change a sent line (it is already on a printed ticket)', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, app } = await setup(db)
      await db.update(tabItems).set({ sentAt: new Date() }).where(eq(tabItems.id, line.id))

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { note: 'no ice' },
      })

      expect(res.statusCode).toBe(409)
      expect(res.json()).toEqual({ error: "Sent items can't be changed" })
    })
  })

  it('refuses to change a voided line', async () => {
    await inRollback(async (db) => {
      const { ana, bojan, tab, line, app } = await setup(db)
      await db
        .update(tabItems)
        .set({ voidedAt: new Date(), voidedBy: bojan.id })
        .where(eq(tabItems.id, line.id))

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { note: 'no ice' },
      })

      expect(res.statusCode).toBe(409)
    })
  })

  it('refuses any change on a closed tab', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, app } = await setup(db)
      await db.update(tabs).set({ closedAt: new Date() }).where(eq(tabs.id, tab.id))

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { note: 'no ice' },
      })

      expect(res.statusCode).toBe(409)
      expect(res.json()).toEqual({ error: 'This tab is closed' })
    })
  })

  it('answers 404 for a line on a different tab, or another venue', async () => {
    await inRollback(async (db) => {
      const { venue, ana, tab, line, app } = await setup(db)
      const [secondTab] = await db
        .insert(tabs)
        .values({ venueId: venue.id, openedBy: ana.id, name: 'Second', people: 2 })
        .returning()
      const other = await seedOtherVenue(db)

      // The right line, but through the wrong tab's URL.
      const wrongTab = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${secondTab!.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: { note: 'x' },
      })
      // Zoran (another venue) can't reach Ana's tab at all.
      const wrongVenue = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(other.waiter.id),
        payload: { note: 'x' },
      })

      expect(wrongTab.statusCode).toBe(404)
      expect(wrongTab.json()).toEqual({ error: 'Item not found' })
      expect(wrongVenue.statusCode).toBe(404)
      expect(wrongVenue.json()).toEqual({ error: 'Tab not found' })
    })
  })

  it('answers 400 for an empty change', async () => {
    await inRollback(async (db) => {
      const { ana, tab, line, app } = await setup(db)

      const res = await app.inject({
        method: 'PATCH',
        url: `/api/tabs/${tab.id}/items/${line.id}`,
        headers: as(ana.id),
        payload: {},
      })

      expect(res.statusCode).toBe(400)
      expect(res.json().issues).toEqual([{ path: [], message: 'Change the person or the note' }])
    })
  })
})
