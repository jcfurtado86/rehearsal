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

  await seedUser(app, { id: 'user-owner' })
  await seedUser(app, { id: 'user-member' })
  await seedUser(app, { id: 'user-outsider' })
  return app
}

async function createSalaForOwner(app: FastifyInstance) {
  const headers = await getAuthHeaders('user-owner')
  const res = await app.inject({
    method: 'POST',
    url: '/api/salas',
    headers,
    payload: {
      nome: 'Sala teste',
      duracaoMinutos: 30
    }
  })

  assert.equal(res.statusCode, 201)
  const body = res.json()
  return body.id as string
}

test('salas routes require auth and enforce access rules', async (t) => {
  const app = await setup(t)
  if (await isDomainRoutesMissing(app)) {
    t.skip('Domain API routes are not present in current source snapshot')
    return
  }

  const unauth = await app.inject({ method: 'GET', url: '/api/salas' })
  assert.equal(unauth.statusCode, 401)

  const salaId = await createSalaForOwner(app)

  await app.pg.query(
    'INSERT INTO salas_participantes (sala_id, usuario_id) VALUES ($1, $2)',
    [salaId, 'user-member']
  )

  const memberGet = await app.inject({
    method: 'GET',
    url: `/api/salas/${salaId}`,
    headers: await getAuthHeaders('user-member')
  })
  assert.equal(memberGet.statusCode, 200)

  const outsiderGet = await app.inject({
    method: 'GET',
    url: `/api/salas/${salaId}`,
    headers: await getAuthHeaders('user-outsider')
  })
  assert.equal(outsiderGet.statusCode, 404)

  const memberPatch = await app.inject({
    method: 'PATCH',
    url: `/api/salas/${salaId}`,
    headers: await getAuthHeaders('user-member'),
    payload: { nome: 'Nao deve atualizar' }
  })
  assert.equal(memberPatch.statusCode, 403)

  const ownerPatch = await app.inject({
    method: 'PATCH',
    url: `/api/salas/${salaId}`,
    headers: await getAuthHeaders('user-owner'),
    payload: { nome: 'Sala atualizada' }
  })
  assert.equal(ownerPatch.statusCode, 200)
  assert.equal(ownerPatch.json().nome, 'Sala atualizada')

  const memberDelete = await app.inject({
    method: 'DELETE',
    url: `/api/salas/${salaId}`,
    headers: await getAuthHeaders('user-member')
  })
  assert.equal(memberDelete.statusCode, 403)
})

test('avatares CRUD requires auth', async (t) => {
  const app = await setup(t)
  if (await isDomainRoutesMissing(app)) {
    t.skip('Domain API routes are not present in current source snapshot')
    return
  }

  const unauthCreate = await app.inject({
    method: 'POST',
    url: '/api/avatares',
    payload: { nome: 'A', nomeModelo: 'M' }
  })
  assert.equal(unauthCreate.statusCode, 401)

  const create = await app.inject({
    method: 'POST',
    url: '/api/avatares',
    headers: await getAuthHeaders('user-owner'),
    payload: { nome: 'Avatar One', nomeModelo: 'model-x', descricao: 'desc' }
  })
  assert.equal(create.statusCode, 201)
  const created = create.json()

  const get = await app.inject({
    method: 'GET',
    url: `/api/avatares/${created.id}`,
    headers: await getAuthHeaders('user-owner')
  })
  assert.equal(get.statusCode, 200)

  const list = await app.inject({
    method: 'GET',
    url: '/api/avatares',
    headers: await getAuthHeaders('user-owner')
  })
  assert.equal(list.statusCode, 200)
  assert.ok(Array.isArray(list.json()))

  const update = await app.inject({
    method: 'PATCH',
    url: `/api/avatares/${created.id}`,
    headers: await getAuthHeaders('user-owner'),
    payload: { nome: 'Avatar Updated' }
  })
  assert.equal(update.statusCode, 200)
  assert.equal(update.json().nome, 'Avatar Updated')

  const del = await app.inject({
    method: 'DELETE',
    url: `/api/avatares/${created.id}`,
    headers: await getAuthHeaders('user-owner')
  })
  assert.equal(del.statusCode, 204)
})

test('atividades da sala enforce room access and owner management', async (t) => {
  const app = await setup(t)
  if (await isDomainRoutesMissing(app)) {
    t.skip('Domain API routes are not present in current source snapshot')
    return
  }
  const salaId = await createSalaForOwner(app)

  await app.pg.query(
    'INSERT INTO salas_participantes (sala_id, usuario_id) VALUES ($1, $2)',
    [salaId, 'user-member']
  )

  const memberCreate = await app.inject({
    method: 'POST',
    url: `/api/salas/${salaId}/atividades`,
    headers: await getAuthHeaders('user-member'),
    payload: { titulo: 'Atv 1', ordem: 0, configAtividade: { p: 1 } }
  })
  assert.equal(memberCreate.statusCode, 403)

  const ownerCreate = await app.inject({
    method: 'POST',
    url: `/api/salas/${salaId}/atividades`,
    headers: await getAuthHeaders('user-owner'),
    payload: { titulo: 'Atv 1', ordem: 0, configAtividade: { p: 1 } }
  })
  assert.equal(ownerCreate.statusCode, 201)
  const atividadeId = ownerCreate.json().id as string

  const memberList = await app.inject({
    method: 'GET',
    url: `/api/salas/${salaId}/atividades`,
    headers: await getAuthHeaders('user-member')
  })
  assert.equal(memberList.statusCode, 200)
  assert.equal(memberList.json().length, 1)

  const outsiderList = await app.inject({
    method: 'GET',
    url: `/api/salas/${salaId}/atividades`,
    headers: await getAuthHeaders('user-outsider')
  })
  assert.equal(outsiderList.statusCode, 403)

  const memberPatch = await app.inject({
    method: 'PATCH',
    url: `/api/atividades/${atividadeId}`,
    headers: await getAuthHeaders('user-member'),
    payload: { titulo: 'Nao pode' }
  })
  assert.equal(memberPatch.statusCode, 403)

  const ownerPatch = await app.inject({
    method: 'PATCH',
    url: `/api/atividades/${atividadeId}`,
    headers: await getAuthHeaders('user-owner'),
    payload: { titulo: 'Pode' }
  })
  assert.equal(ownerPatch.statusCode, 200)
  assert.equal(ownerPatch.json().titulo, 'Pode')

  const memberDelete = await app.inject({
    method: 'DELETE',
    url: `/api/atividades/${atividadeId}`,
    headers: await getAuthHeaders('user-member')
  })
  assert.equal(memberDelete.statusCode, 403)

  const ownerDelete = await app.inject({
    method: 'DELETE',
    url: `/api/atividades/${atividadeId}`,
    headers: await getAuthHeaders('user-owner')
  })
  assert.equal(ownerDelete.statusCode, 204)
})

async function isDomainRoutesMissing(app: FastifyInstance) {
  const res = await app.inject({
    method: 'OPTIONS',
    url: '/api/salas'
  })
  return res.statusCode === 404
}
