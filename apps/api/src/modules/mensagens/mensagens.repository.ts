import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'
import { quoteColumn } from '../../shared/db/mapper'

const selectCols = 'id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em'

export async function listByIds(fastify: FastifyInstance, ids: string[]): Promise<DbRow[]> {
  const manyResult = await fastify.pg.query<DbRow>(
    `SELECT ${selectCols} FROM mensagens_chat WHERE id::text = ANY($1::text[])`,
    [ids]
  )
  return manyResult.rows
}

export async function countAll(fastify: FastifyInstance): Promise<number> {
  const countResult = await fastify.pg.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM mensagens_chat')
  return Number.parseInt(countResult.rows[0]?.count ?? '0', 10)
}

export async function listPaged(
  fastify: FastifyInstance,
  params: { sortColumn: string; sortDirection: 'ASC' | 'DESC'; limit?: number; offset: number }
): Promise<DbRow[]> {
  const { sortColumn, sortDirection, limit, offset } = params
  const queryParams: unknown[] = []
  let listSql = `SELECT ${selectCols} FROM mensagens_chat ORDER BY ${quoteColumn(sortColumn)} ${sortDirection}`
  if (limit !== undefined && limit > 0) {
    queryParams.push(limit)
    listSql += ` LIMIT $${queryParams.length}`
  }
  if (offset > 0) {
    queryParams.push(offset)
    listSql += ` OFFSET $${queryParams.length}`
  }
  const listResult = await fastify.pg.query<DbRow>(listSql, queryParams)
  return listResult.rows
}

export async function getById(fastify: FastifyInstance, id: string): Promise<DbRow | null> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT ${selectCols} FROM mensagens_chat WHERE id::text = $1`,
    [id]
  )
  return result.rows.length === 0 ? null : result.rows[0]
}

export async function getByIdForPatch(fastify: FastifyInstance, id: string): Promise<DbRow | null> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo FROM mensagens_chat WHERE id::text = $1`,
    [id]
  )
  return result.rows.length === 0 ? null : result.rows[0]
}

export async function updateRow(
  fastify: FastifyInstance,
  params: {
    salaId: string
    userId: string | null
    avatarId: string | null
    papel: string
    content: string
    id: string
  }
): Promise<DbRow | null> {
  const { salaId, userId, avatarId, papel, content, id } = params
  const updated = await fastify.pg.query<DbRow>(
    `UPDATE mensagens_chat SET sala_id = $1::uuid, usuario_id = $2, avatar_id = $3::uuid, papel = $4, conteudo = $5
     WHERE id::text = $6
     RETURNING ${selectCols}`,
    [salaId, userId, avatarId, papel, content, id]
  )
  return updated.rows.length === 0 ? null : updated.rows[0]
}

export async function deleteById(fastify: FastifyInstance, id: string): Promise<DbRow | null> {
  const result = await fastify.pg.query<DbRow>(
    `DELETE FROM mensagens_chat WHERE id::text = $1 RETURNING ${selectCols}`,
    [id]
  )
  return result.rows.length === 0 ? null : result.rows[0]
}

export async function listBySalaId(fastify: FastifyInstance, salaId: string): Promise<DbRow[]> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT ${selectCols}
     FROM mensagens_chat
     WHERE sala_id::text = $1
     ORDER BY criado_em ASC, id ASC`,
    [salaId]
  )
  return result.rows
}
