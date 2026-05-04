import type { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import fp from 'fastify-plugin'
import { serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'
import rootRoute from '../../src/routes/root'
import sensiblePlugin from '../../src/plugins/sensible'
import internalAuthPlugin from '../../src/plugins/internal-auth'
import zzErrorHandler from '../../src/plugins/zz-error-handler'
import { closeTestDb, getTestPgPool, resetTestDbSchema } from '../db/pglite'

const TEST_INTERNAL_TOKEN = 'test-internal-token-1234567890'

export async function buildTestApp() {
  process.env.NODE_ENV = 'test'
  process.env.DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://unused-in-tests'
  process.env.INTERNAL_API_TOKEN = TEST_INTERNAL_TOKEN

  const app = Fastify({
    logger: false,
    ajv: {
      customOptions: {
        coerceTypes: true,
        removeAdditional: 'all'
      }
    }
  })
    .withTypeProvider<ZodTypeProvider>()

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  await resetTestDbSchema()

  await app.register(fp(async (instance) => {
    const pool = await getTestPgPool()

    instance.decorate('config', {
      DATABASE_URL: process.env.DATABASE_URL as string,
      INTERNAL_API_TOKEN: TEST_INTERNAL_TOKEN
    })

    instance.decorate('pg', {
      pool: pool as any,
      query: pool.query.bind(pool) as any
    })
  }, { name: '@fastify/postgres' }))

  await app.register(fp(async () => {}, { name: '@fastify/env' }))

  await app.register(sensiblePlugin)
  await app.register(internalAuthPlugin)
  await app.register(zzErrorHandler)

  await app.register(rootRoute)
  await registerOptionalApiRoutes(app)

  await app.ready()
  return app
}

/**
 * Insert a user row directly. The API no longer owns authentication, so the
 * BFF tests inject the canonical `user` row that Fastify routes expect when
 * resolving `request.actor.userId` against domain tables.
 */
export async function seedUser(app: FastifyInstance, user: { id: string, email?: string, name?: string, role?: string }) {
  await app.pg.query(
    `INSERT INTO "user"
        (id, name, email, "emailVerified", role, "updatedAt")
     VALUES ($1, $2, $3, TRUE, $4, NOW())
     ON CONFLICT (id) DO UPDATE
     SET name = EXCLUDED.name,
         email = EXCLUDED.email,
         role = EXCLUDED.role`,
    [user.id, user.name ?? user.id, user.email ?? `${user.id}@example.test`, user.role ?? 'user']
  )
}

export function getAuthHeaders(userId: string, role = 'user') {
  return {
    authorization: `Bearer ${TEST_INTERNAL_TOKEN}`,
    'x-actor-user-id': userId,
    'x-actor-role': role,
  }
}

export async function closeTestResources() {
  await closeTestDb()
}

async function registerOptionalApiRoutes(app: FastifyInstance) {
  const apiRoutes = await import('../../src/routes/api')
  await app.register(apiRoutes.default, { prefix: '/api' })
}
