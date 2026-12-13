import Fastify, { type FastifyError } from 'fastify'
import { db as defaultDb, pool, type Db } from './db/client.js'
import { healthRoutes } from './routes/health.js'
import { staffRoutes } from './routes/staff.js'
import { tabsRoutes } from './routes/tabs.js'
import { itemsRoutes } from './routes/items.js'
import { tabItemsRoutes } from './routes/tab-items.js'

declare module 'fastify' {
  interface FastifyInstance {
    db: Db
  }
}

type BuildAppOptions = {
  logger?: boolean
  // Which database the routes use. Default: the real one. Tests pass a transaction from
  // inRollback(), so everything a route writes is rolled back after the test.
  db?: Db
}

// Builds the app WITHOUT starting a server. index.ts starts it for real;
// tests call app.inject() to send fake requests straight in, no network or port needed.
export function buildApp({ logger = true, db = defaultDb }: BuildAppOptions = {}) {
  const app = Fastify({ logger })

  // Routes reach the database through app.db (request.server.db), never by importing it,
  // so a test can swap it.
  app.decorate('db', db)
  // Filled in by requireUser (current-user.ts) on routes that need a waiter.
  app.decorateRequest('user', null)

  // One error shape for every client error. Zod failures already answer via parseBody(); this
  // catches Fastify's own 4xx (malformed JSON, empty JSON body, ...) so they look the same:
  // { error, issues: [] }. Anything else is our bug: log it, and don't leak details.
  app.setErrorHandler((err: FastifyError, request, reply) => {
    const status = err.statusCode ?? 500
    if (status >= 400 && status < 500) {
      return reply.code(status).send({ error: err.message, issues: [] })
    }
    request.log.error({ err }, 'unhandled error')
    return reply.code(500).send({ error: 'Something went wrong' })
  })

  // Every API route lives under /api, so Caddy can send /api/* here and everything else to Next.js.
  app.register(healthRoutes, { prefix: '/api' })
  app.register(staffRoutes, { prefix: '/api' })
  app.register(tabsRoutes, { prefix: '/api' })
  app.register(tabItemsRoutes, { prefix: '/api' })
  app.register(itemsRoutes, { prefix: '/api' })

  // Close the pool only if it's ours. A test's transaction belongs to the test,
  // and other test files still need the pool.
  app.addHook('onClose', async () => {
    if (db === defaultDb) await pool.end()
  })

  return app
}
