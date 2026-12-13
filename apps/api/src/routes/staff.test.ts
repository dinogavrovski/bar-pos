import { afterAll, describe, expect, it } from 'vitest'
import { pool } from '../db/client.js'
import { buildApp } from '../app.js'
import { inRollback, seedBasics } from '../test/db.js'

// The app gets the test's transaction as its database, so nothing outlives the test.
afterAll(async () => {
  await pool.end()
})

describe('GET /api/staff', () => {
  it('lists the staff by name, without their PINs', async () => {
    await inRollback(async (db) => {
      const { ana, bojan } = await seedBasics(db)
      const app = buildApp({ logger: false, db })

      const res = await app.inject({ method: 'GET', url: '/api/staff' })
      const staff = res.json<{ id: number; name: string; role: string }[]>()

      expect(res.statusCode).toBe(200)
      // The test database may hold other rows (e.g. from the dev seed), so look for ours.
      expect(staff).toEqual(
        expect.arrayContaining([
          { id: ana.id, name: 'Ana', role: 'normal' },
          { id: bojan.id, name: 'Bojan', role: 'admin' },
        ]),
      )
      // Every entry has exactly these fields, so no PIN (or anything else) can slip in.
      for (const member of staff) {
        expect(Object.keys(member).sort()).toEqual(['id', 'name', 'role'])
      }
    })
  })
})
