import { afterAll, describe, expect, it } from 'vitest'
import { pool } from '../db/client.js'
import { buildApp } from '../app.js'
import { eq } from 'drizzle-orm'
import { tabItems, tabs } from '../db/schema/index.js'
import { inRollback, seedBasics } from '../test/db.js'
import { seedOtherVenue } from '../test/other-venue.js'

afterAll(async () => {
  await pool.end()
})

// The faked login (until Phase 4): the terminal sends the waiter's id in this header.
const as = (userId: number) => ({ 'x-user-id': String(userId) })

describe('GET /api/tabs', () => {
  // Example to copy. The pattern for every route test:
  //   1. inRollback + seedBasics: a clean database with a venue, Ana (normal), Bojan (admin)
  //      and one open tab "Marko's group" opened by Ana
  //   2. buildApp({ db }): the app uses the test's transaction, so it's all rolled back after
  //   3. app.inject: send a fake request, no server or port needed
  //   4. check the status code, then the body
  it("lists only the waiter's own open tabs", async () => {
    await inRollback(async (db) => {
      const { venue, ana, bojan, tab } = await seedBasics(db)
      // Two tabs that must NOT show up for Ana: one closed, one opened by Bojan.
      await db.insert(tabs).values([
        {
          venueId: venue.id,
          openedBy: ana.id,
          name: 'Closed one',
          people: 2,
          openedAt: new Date('2026-12-10T18:00:00Z'),
          closedAt: new Date('2026-12-10T19:00:00Z'),
        },
        { venueId: venue.id, openedBy: bojan.id, name: "Bojan's table", people: 4 },
      ])
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/tabs', headers: as(ana.id) })

      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual([
        { id: tab.id, name: "Marko's group", people: 3, openedAt: tab.openedAt.toISOString() },
      ])
    })
  })

  it('answers 401 without an x-user-id header', async () => {
    await inRollback(async (db) => {
      await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/tabs' })

      expect(res.statusCode).toBe(401)
      expect(res.json()).toEqual({ error: 'Pick who you are first' })
    })
  })

  it('answers 401 for a user id that does not exist', async () => {
    await inRollback(async (db) => {
      await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/tabs', headers: as(999_999) })

      expect(res.statusCode).toBe(401)
    })
  })

  it('answers 401 (not 500) for an id too big for the database', async () => {
    await inRollback(async (db) => {
      await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/tabs', headers: as(3_000_000_000) })

      expect(res.statusCode).toBe(401)
    })
  })

  it('lists the newest tab first', async () => {
    await inRollback(async (db) => {
      const { venue, ana, tab } = await seedBasics(db)
      // seedBasics' tab was opened "now"; this one an hour later, so it must come first.
      const [newer] = await db
        .insert(tabs)
        .values({
          venueId: venue.id,
          openedBy: ana.id,
          name: 'Table 4',
          people: 2,
          openedAt: new Date(tab.openedAt.getTime() + 60 * 60 * 1000),
        })
        .returning()
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/tabs', headers: as(ana.id) })

      expect(res.statusCode).toBe(200)
      expect(res.json<{ id: number }[]>().map((t) => t.id)).toEqual([newer!.id, tab.id])
    })
  })
})

describe('POST /api/tabs', () => {
  it('opens a tab for the current waiter: 201, and the row is in the database', async () => {
    await inRollback(async (db) => {
      const { venue, ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: as(ana.id),
        payload: { name: 'Table 4', people: 2 },
      })

      expect(res.statusCode).toBe(201)
      const body = res.json<{ id: number; name: string; people: number; openedAt: string }>()
      expect(body).toMatchObject({ name: 'Table 4', people: 2 })
      expect(typeof body.openedAt).toBe('string')

      // The response is not enough: check what was actually saved, and who it belongs to.
      const [row] = await db.select().from(tabs).where(eq(tabs.id, body.id))
      expect(row).toMatchObject({
        venueId: venue.id,
        openedBy: ana.id,
        name: 'Table 4',
        people: 2,
        closedAt: null,
      })
    })
  })

  it('trims the name (the shared schema does it)', async () => {
    await inRollback(async (db) => {
      const { ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: as(ana.id),
        payload: { name: '   Table 4  ', people: 2 },
      })

      expect(res.statusCode).toBe(201)
      expect(res.json<{ name: string }>().name).toBe('Table 4')
    })
  })

  it("answers 400 with the shared schema's message for an empty name", async () => {
    await inRollback(async (db) => {
      const { ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: as(ana.id),
        payload: { name: '   ', people: 2 },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json()).toEqual({
        error: 'Invalid request',
        issues: [{ path: ['name'], message: 'Name is required' }],
      })
    })
  })

  it('answers 400 for people 0, and saves nothing', async () => {
    await inRollback(async (db) => {
      const { ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: as(ana.id),
        payload: { name: 'Table 4', people: 0 },
      })

      expect(res.statusCode).toBe(400)
      expect(res.json<{ issues: { path: string[] }[] }>().issues[0]?.path).toEqual(['people'])
      // Only seedBasics' tab is Ana's: the bad request didn't create one. (Filter by Ana, because
      // the dev database may hold other tabs, e.g. ones you opened in the browser.)
      expect(await db.select().from(tabs).where(eq(tabs.openedBy, ana.id))).toHaveLength(1)
    })
  })

  it('ignores openedBy and venueId sent in the body', async () => {
    await inRollback(async (db) => {
      const { venue, ana, bojan } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: as(ana.id),
        // A client trying to open a tab in Bojan's name, in another venue.
        payload: { name: 'Table 4', people: 2, openedBy: bojan.id, venueId: 999_999 },
      })

      expect(res.statusCode).toBe(201)
      const [row] = await db.select().from(tabs).where(eq(tabs.id, res.json<{ id: number }>().id))
      expect(row).toMatchObject({ openedBy: ana.id, venueId: venue.id })
    })
  })

  it('answers 400 in the same { error, issues } shape for malformed JSON', async () => {
    await inRollback(async (db) => {
      const { ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        headers: { ...as(ana.id), 'content-type': 'application/json' },
        payload: '{"name":',
      })

      expect(res.statusCode).toBe(400)
      expect(res.json()).toMatchObject({ error: expect.any(String), issues: [] })
    })
  })

  it('answers 401 without an x-user-id header', async () => {
    await inRollback(async (db) => {
      await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'POST',
        url: '/api/tabs',
        payload: { name: 'Table 4', people: 2 },
      })

      expect(res.statusCode).toBe(401)
    })
  })
})

describe('GET /api/tabs/:id', () => {
  it('returns the tab with its lines, oldest first, without voided ones', async () => {
    await inRollback(async (db) => {
      const { ana, bojan, espresso, tab } = await seedBasics(db)
      const sentAt = new Date('2026-12-13T18:00:00Z')
      const [first, , third] = await db
        .insert(tabItems)
        .values([
          { tabId: tab.id, itemId: espresso.id, price: 8000, createdBy: ana.id, person: 1, sentAt },
          // voided: kept in the DB for the audit trail, but not on the tab screen
          {
            tabId: tab.id,
            itemId: espresso.id,
            price: 8000,
            createdBy: ana.id,
            voidedAt: new Date(),
            voidedBy: bojan.id,
          },
          { tabId: tab.id, itemId: espresso.id, price: 8000, createdBy: ana.id, note: 'no sugar' },
        ])
        .returning()
      const app = buildApp({ logger: false, db })

      const res = await app.inject({
        method: 'GET',
        url: `/api/tabs/${tab.id}`,
        headers: as(ana.id),
      })

      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({
        id: tab.id,
        name: "Marko's group",
        people: 3,
        openedAt: tab.openedAt.toISOString(),
        closedAt: null,
        items: [
          {
            id: first!.id,
            itemId: espresso.id,
            name: 'Espresso',
            price: 8000,
            person: 1,
            note: null,
            sentAt: sentAt.toISOString(),
          },
          {
            id: third!.id,
            itemId: espresso.id,
            name: 'Espresso',
            price: 8000,
            person: null,
            note: 'no sugar',
            sentAt: null,
          },
        ],
      })
    })
  })

  it("lets another waiter of the venue open it, but not another venue's waiter", async () => {
    await inRollback(async (db) => {
      const { bojan, tab } = await seedBasics(db) // Ana's tab
      const other = await seedOtherVenue(db)
      const app = buildApp({ logger: false, db })

      const sameVenue = await app.inject({
        method: 'GET',
        url: `/api/tabs/${tab.id}`,
        headers: as(bojan.id),
      })
      const otherVenue = await app.inject({
        method: 'GET',
        url: `/api/tabs/${tab.id}`,
        headers: as(other.waiter.id),
      })

      expect(sameVenue.statusCode).toBe(200)
      expect(otherVenue.statusCode).toBe(404)
      expect(otherVenue.json()).toEqual({ error: 'Tab not found' })
    })
  })

  it('answers 404 (not 500) for ids that cannot be a tab', async () => {
    await inRollback(async (db) => {
      const { ana } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      for (const id of ['999999', 'abc', '1.5', '99999999999']) {
        const res = await app.inject({ method: 'GET', url: `/api/tabs/${id}`, headers: as(ana.id) })
        expect(res.statusCode, `tab id ${id}`).toBe(404)
      }
    })
  })
})
