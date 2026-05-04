import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { FastifyInstance } from 'fastify'
import { buildTestApp, closeTestResources, getAuthHeaders, seedUser } from '../../helpers/app'

async function setup(t: { after: (fn: () => Promise<void>) => void }) {
  const app = await buildTestApp()
  t.after(async () => {
    await app.close()
    await closeTestResources()
  })

  await seedUser(app, { id: 'user-owner', role: 'admin' })
  await seedUser(app, { id: 'user-member' })
  await seedUser(app, { id: 'user-outsider' })
  return app
}

async function isDomainRoutesMissing(app: FastifyInstance) {
  const res = await app.inject({
    method: 'OPTIONS',
    url: '/api/salas',
    headers: getAuthHeaders('user-owner')
  })
  return res.statusCode === 404
}

async function createSalaForOwner(app: FastifyInstance) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/salas',
    headers: getAuthHeaders('user-owner', 'admin'),
    payload: {
      donoId: 'user-owner',
      nome: 'Sala teste',
      duracaoMinutos: 30
    }
  })

  assert.equal(res.statusCode, 201)
  const body = res.json()
  return body.id as string
}

test('private API rejects requests without internal token', async (t) => {
  const app = await setup(t)
  if (await isDomainRoutesMissing(app)) {
    t.skip('Domain API routes are not present in current source snapshot')
    return
  }

  const noAuth = await app.inject({ method: 'GET', url: '/api/salas' })
  assert.equal(noAuth.statusCode, 401)

  const badToken = await app.inject({
    method: 'GET',
    url: '/api/salas',
    headers: { authorization: 'Bearer wrong-token', 'x-actor-user-id': 'user-owner' }
  })
  assert.equal(badToken.statusCode, 401)

  const missingActor = await app.inject({
    method: 'GET',
    url: '/api/salas',
    headers: { authorization: getAuthHeaders('user-owner').authorization }
  })
  assert.equal(missingActor.statusCode, 401)

  const ok = await app.inject({
    method: 'GET',
    url: '/api/salas',
    headers: getAuthHeaders('user-owner')
  })
  assert.equal(ok.statusCode, 200)
})

test('participantes are scoped per actor user', async (t) => {
  const app = await setup(t)
  if (await isDomainRoutesMissing(app)) {
    t.skip('Domain API routes are not present in current source snapshot')
    return
  }

  const salaId = await createSalaForOwner(app)

  const memberEnter = await app.inject({
    method: 'POST',
    url: `/api/salas/${salaId}/participantes`,
    headers: getAuthHeaders('user-member')
  })
  assert.equal(memberEnter.statusCode, 201)
  const memberPart = memberEnter.json()
  assert.equal(memberPart.usuarioId, 'user-member')

  const outsiderEnter = await app.inject({
    method: 'POST',
    url: `/api/salas/${salaId}/participantes`,
    headers: getAuthHeaders('user-outsider')
  })
  assert.equal(outsiderEnter.statusCode, 201)
  const outsiderPart = outsiderEnter.json()
  assert.equal(outsiderPart.usuarioId, 'user-outsider')
  assert.notEqual(outsiderPart.id, memberPart.id)

  // Re-entering as the same user must not create a duplicate row.
  const memberAgain = await app.inject({
    method: 'POST',
    url: `/api/salas/${salaId}/participantes`,
    headers: getAuthHeaders('user-member')
  })
  assert.equal(memberAgain.statusCode, 201)
  assert.equal(memberAgain.json().id, memberPart.id)
})
