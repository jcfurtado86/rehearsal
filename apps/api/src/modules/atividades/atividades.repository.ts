import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'

export async function insertAtividade(
  fastify: FastifyInstance,
  params: { columnList: string; placeholders: string; values: unknown[] }
): Promise<DbRow> {
  const { columnList, placeholders, values } = params
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO atividades (${columnList}) VALUES (${placeholders}) RETURNING *`,
    values
  )
  return result.rows[0]
}

export async function listAtividadesBySala(fastify: FastifyInstance, salaId: string): Promise<DbRow[]> {
  const result = await fastify.pg.query<DbRow>(
    'SELECT * FROM atividades WHERE sala_id::text = $1 ORDER BY ordem ASC, criado_em ASC',
    [salaId]
  )
  return result.rows
}
