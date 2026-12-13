import * as schema from '../db/schema/index.js'
import type { TestDb } from './db.js'

/**
 * A second venue with its own waiter, menu item and open tab. Route tests use it to prove a
 * waiter can never see or touch another venue's tabs or order from another venue's menu.
 */
export async function seedOtherVenue(db: TestDb) {
  const [venue] = await db.insert(schema.venues).values({ name: 'Other Bar' }).returning()
  if (!venue) throw new Error('seed failed: other venue')
  const [waiter] = await db
    .insert(schema.users)
    .values({ venueId: venue.id, name: 'Zoran', pin: '1111', role: 'normal' })
    .returning()
  const [item] = await db
    .insert(schema.items)
    .values({ venueId: venue.id, name: 'Rakija', category: 'Ракија', station: 'bar', price: 12000 })
    .returning()
  const [tab] = await db
    .insert(schema.tabs)
    .values({ venueId: venue.id, openedBy: waiter!.id, name: 'Other table', people: 2 })
    .returning()
  if (!waiter || !item || !tab) throw new Error('seed failed: other venue rows')
  return { venue, waiter, item, tab }
}
