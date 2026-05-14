import assert from 'node:assert/strict'
import { test } from 'node:test'
import Fastify from 'fastify'
import fp from 'fastify-plugin'
import internalAuthPlugin from '../../src/plugins/internal-auth'

async function buildApp() {
  const app = Fastify({ logger: false })

  app.decorate('config', {
    DATABASE_URL: 'postgres://unused-in-tests',
    INTERNAL_API_TOKEN: 'test-internal-token-1234567890',
  })

  await app.register(fp(async () => {}, { name: '@fastify/env' }))
  await app.register(internalAuthPlugin)

  app.get('/assets/backgrounds/background-2.jpg', async () => {
    return { ok: true }
  })

  app.get('/api/private', async (request) => {
    return { actor: request.actor }
  })

  await app.ready()
  return app
}

test('asset routes stay public without origin or auth headers', async (t) => {
  const app = await buildApp()
  t.after(async () => {
    await app.close()
  })

  const res = await app.inject({
    method: 'GET',
    url: '/assets/backgrounds/background-2.jpg',
    headers: {
      host: 'localhost:3001',
    }
  })

  assert.equal(res.statusCode, 200)
  assert.deepEqual(res.json(), { ok: true })
})

test('non-public routes still require internal auth', async (t) => {
  const app = await buildApp()
  t.after(async () => {
    await app.close()
  })

  const res = await app.inject({
    method: 'GET',
    url: '/api/private',
    headers: {
      host: 'localhost:3001',
    }
  })

  assert.equal(res.statusCode, 401)
  assert.deepEqual(res.json(), { error: 'unauthorized internal API call' })
})
