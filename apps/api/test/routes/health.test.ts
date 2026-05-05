import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTestApp, closeTestResources } from '../helpers/app'

async function setup(t: { after: (fn: () => Promise<void>) => void }) {
  const app = await buildTestApp()
  t.after(async () => {
    await app.close()
    await closeTestResources()
  })
  return app
}

test('health endpoints are public and report database availability', { timeout: 15000 }, async (t) => {
  const app = await setup(t)
  const originalQuery = app.pg.query.bind(app.pg)

  app.pg.query = (async (...args: Parameters<typeof originalQuery>) => {
    if (typeof args[0] === 'string' && args[0] === 'SELECT 1') {
      return { rows: [{ '?column?': 1 }], rowCount: 1 } as Awaited<ReturnType<typeof originalQuery>>
    }

    return originalQuery(...args)
  }) as typeof app.pg.query

  const rootHealth = await app.inject({
    method: 'GET',
    url: '/health'
  })
  assert.equal(rootHealth.statusCode, 200)
  assert.deepEqual(rootHealth.json(), { ok: true, database: 'up' })

  const apiHealth = await app.inject({
    method: 'GET',
    url: '/api/health'
  })
  assert.equal(apiHealth.statusCode, 200)
  assert.deepEqual(apiHealth.json(), { ok: true, database: 'up' })
})

test('health endpoints return 503 when the database is unavailable', { timeout: 15000 }, async (t) => {
  const app = await setup(t)
  const originalQuery = app.pg.query.bind(app.pg)

  app.pg.query = (async (...args: Parameters<typeof originalQuery>) => {
    if (typeof args[0] === 'string' && args[0] === 'SELECT 1') {
      const error = new Error('connect ECONNREFUSED 127.0.0.1:5432') as NodeJS.ErrnoException
      error.code = 'ECONNREFUSED'
      throw error
    }

    return originalQuery(...args)
  }) as typeof app.pg.query

  const res = await app.inject({
    method: 'GET',
    url: '/api/health'
  })

  assert.equal(res.statusCode, 503)
  assert.deepEqual(res.json(), { ok: false, database: 'down' })
})
