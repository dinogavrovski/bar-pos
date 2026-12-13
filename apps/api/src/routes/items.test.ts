import { afterAll, describe, expect, it } from 'vitest'
import { pool } from '../db/client.js'
import { buildApp } from '../app.js'
import { items } from '../db/schema/index.js'
import { inRollback, seedBasics } from '../test/db.js'
import { seedOtherVenue } from '../test/other-venue.js'

afterAll(async () => {
  await pool.end()
})

const as = (userId: number) => ({ 'x-user-id': String(userId) })

describe('GET /api/items', () => {
  it("lists only the waiter's venue menu, by category, then name", async () => {
    await inRollback(async (db) => {
      const { venue, ana, espresso } = await seedBasics(db) // Espresso, category Кафе
      await db.insert(items).values([
        { venueId: venue.id, name: 'Пелинковац', category: 'Ликери', station: 'bar', price: 15000 },
        { venueId: venue.id, name: 'Амаро', category: 'Ликери', station: 'bar', price: 16000 },
      ])
      await seedOtherVenue(db) // its Rakija must not show up
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/items', headers: as(ana.id) })

      expect(res.statusCode).toBe(200)
      const menu = res.json() as { name: string; category: string }[]
      expect(menu.map((i) => `${i.category} / ${i.name}`)).toEqual([
        'Кафе / Espresso',
        'Ликери / Амаро',
        'Ликери / Пелинковац',
      ])
      expect(menu[0]).toEqual({
        id: espresso.id,
        name: 'Espresso',
        description: null,
        category: 'Кафе',
        station: 'bar',
        price: 8000,
      })
    })
  })

  it('answers 401 without an x-user-id header', async () => {
    await inRollback(async (db) => {
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/items' })

      expect(res.statusCode).toBe(401)
    })
  })
})
