import type { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import fp from 'fastify-plugin'
import rootRoute from '../../src/routes/root'
import authRoute from '../../src/routes/auth'
import sensiblePlugin from '../../src/plugins/sensible'
import authPlugin from '../../src/plugins/auth'
import { buildAuthTest } from '../db/auth.test'
import { closeTestDb, getTestPgPool, resetTestDbSchema } from '../db/pglite'

export async function buildTestApp() {
  process.env.NODE_ENV = 'test'
  process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-secret'
  process.env.BETTER_AUTH_URL = process.env.BETTER_AUTH_URL ?? 'http://localhost'
  process.env.DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://unused-in-tests'

  const app = Fastify({
    logger: false,
    ajv: {
      customOptions: {
        coerceTypes: 'array',
        removeAdditional: 'all'
      }
    }
  })

  await resetTestDbSchema()

  await app.register(fp(async (instance) => {
    const pool = await getTestPgPool()

    instance.decorate('config', {
      DATABASE_URL: process.env.DATABASE_URL as string,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET as string
    })

    instance.decorate('pg', {
      pool: pool as any,
      query: pool.query.bind(pool) as any
    })
  }, { name: '@fastify/postgres' }))

  await app.register(fp(async () => {}, { name: '@fastify/env' }))

  await app.register(sensiblePlugin)
  await app.register(authPlugin)

  await app.register(rootRoute)
  await app.register(authRoute)

  // Register domain routes only if present in source.
  await registerOptionalApiRoutes(app)

  await app.ready()
  return app
}

export async function seedUser(app: FastifyInstance, user: { id: string, email?: string, name?: string, role?: string }) {
  const auth = await buildAuthTest()
  const ctx = await (auth as any).$context
  const test = ctx.test
  const newUser = test.createUser({
    id: user.id,
    name: user.name ?? user.id,
    email: user.email ?? `${user.id}@example.test`,
    role: user.role ?? 'user'
  })
  await test.saveUser(newUser)
  await app.pg.query('SELECT 1')
}

export async function getAuthHeaders(userId: string) {
  const auth = await buildAuthTest()
  const ctx = await (auth as any).$context
  const test = ctx.test
  const headers = await test.getAuthHeaders({ userId })
  return Object.fromEntries(headers.entries())
}

export async function closeTestResources() {
  await closeTestDb()
}

async function registerOptionalApiRoutes(app: FastifyInstance) {
  try {
    const apiRoutes = await import('../../src/routes/api')
    await app.register(apiRoutes.default, { prefix: '/api' })
  } catch {
    // Route file does not exist in this workspace snapshot.
  }
}
