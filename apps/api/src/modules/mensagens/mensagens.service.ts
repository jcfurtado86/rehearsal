import type { ChatRole, MensagemInput } from '@talkora/shared'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { httpError } from '../../shared/http/http-error'
import type { DbRow } from '../../shared/db/mapper'
import { normalizeIdsFromQuery, parseRefineListPagination } from '../../shared/http/pagination'
import { resolveMensagemActors } from '../../shared/domain/mensagens'
import * as salasService from '../salas/salas.service'
import * as repo from './mensagens.repository'
import { rowToMensagemApi, toApiRole, toDbPapel } from './mensagens.mappers'

const mensagemSortColumns = ['id', 'sala_id', 'criado_em']

async function insertMensagemRow(
  fastify: FastifyInstance,
  salaId: string,
  actorUserId: string,
  payload: MensagemInput
): Promise<DbRow> {
  const role = payload.role ?? 'user'
  const content = payload.content?.trim()
  if (!content) httpError(400, 'content is required')

  const sala = await salasService.getSalaLifecycle(fastify, salaId)
  const participante = await salasService.ensureSalaParticipante(fastify, salaId, actorUserId)
  await salasService.assertSalaOpenForParticipante(fastify, participante, sala.duracaoMinutos)

  const payloadForActors: MensagemInput = role === 'user' ? { ...payload, userId: actorUserId } : payload
  const actors = await resolveMensagemActors(fastify, salaId, role, payloadForActors)

  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO mensagens_chat (sala_id, usuario_id, avatar_id, papel, conteudo)
     VALUES ($1::uuid, $2, $3::uuid, $4, $5)
     RETURNING id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em`,
    [salaId, actors.userId, actors.avatarId, toDbPapel(role), content]
  )
  return result.rows[0]
}

export async function listGlobal(fastify: FastifyInstance, query: Record<string, unknown>, reply: FastifyReply) {
  const ids = normalizeIdsFromQuery(query as { id?: string | string[] })
  if (ids.length > 0) {
    const rows = await repo.listByIds(fastify, ids)
    return rows.map(rowToMensagemApi)
  }

  const { limit, offset } = parseRefineListPagination(query as {
    page?: string
    current?: string
    perPage?: string
    pageSize?: string
    _start?: string
    _end?: string
  })
  const sort = typeof query._sort === 'string' ? query._sort : undefined
  const order = typeof query._order === 'string' ? query._order : undefined
  const sortColumn: string = sort && mensagemSortColumns.includes(sort) ? sort : 'criado_em'
  const sortDirection = order?.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

  const total = await repo.countAll(fastify)
  const rows = await repo.listPaged(fastify, { sortColumn, sortDirection, limit, offset })
  reply.header('x-total-count', String(total))
  return rows.map(rowToMensagemApi)
}

export async function getOne(fastify: FastifyInstance, id: string) {
  const row = await repo.getById(fastify, id)
  if (!row) httpError(404, 'mensagens not found')
  return rowToMensagemApi(row)
}

export async function createGlobal(
  fastify: FastifyInstance,
  actorUserId: string,
  body: { salaId: string } & MensagemInput
) {
  const row = await insertMensagemRow(fastify, body.salaId, actorUserId, body)
  return rowToMensagemApi(row)
}

export async function patchGlobal(fastify: FastifyInstance, id: string, body: MensagemInput) {
  const row0 = await repo.getByIdForPatch(fastify, id)
  if (!row0) httpError(404, 'mensagens not found')

  const salaNext = typeof body.salaId === 'string' ? body.salaId.trim() : String(row0.sala_id)
  const roleNext: ChatRole = body.role ?? toApiRole(row0.papel)
  let contentNext: string
  if (typeof body.content === 'string') contentNext = body.content.trim()
  else contentNext = String(row0.conteudo ?? '').trim()
  if (!contentNext) httpError(400, 'content is required')

  const resolverPayload: MensagemInput = {
    salaId: salaNext,
    role: roleNext,
    content: contentNext
  }
  if (typeof body.userId === 'string') resolverPayload.userId = body.userId
  else if (roleNext === 'user' && row0.usuario_id) resolverPayload.userId = String(row0.usuario_id)

  if (typeof body.avatarId === 'string') resolverPayload.avatarId = body.avatarId
  else if (roleNext === 'assistant' && row0.avatar_id) resolverPayload.avatarId = String(row0.avatar_id)

  const actors = await resolveMensagemActors(fastify, salaNext, roleNext, resolverPayload)
  const updated = await repo.updateRow(fastify, {
    salaId: salaNext,
    userId: actors.userId,
    avatarId: actors.avatarId,
    papel: toDbPapel(roleNext),
    content: contentNext,
    id
  })
  if (!updated) httpError(404, 'mensagens not found')
  return rowToMensagemApi(updated)
}

export async function deleteOne(fastify: FastifyInstance, id: string) {
  const row = await repo.deleteById(fastify, id)
  if (!row) httpError(404, 'mensagens not found')
  return rowToMensagemApi(row)
}

export async function listForSala(fastify: FastifyInstance, salaId: string) {
  const rows = await repo.listBySalaId(fastify, salaId)
  return rows.map(rowToMensagemApi)
}

export async function createInSala(fastify: FastifyInstance, salaId: string, actorUserId: string, body: MensagemInput) {
  const row = await insertMensagemRow(fastify, salaId, actorUserId, body)
  return rowToMensagemApi(row)
}
