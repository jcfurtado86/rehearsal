import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'

export async function insertAtividade(
  fastify: FastifyInstance,
  params: { columnList: string; placeholders: string; values: unknown[] }
): Promise<DbRow> {
  const { columnList, placeholders, values } = params
  const sql =
    values.length === 0
      ? 'INSERT INTO atividades DEFAULT VALUES RETURNING *'
      : `INSERT INTO atividades (${columnList}) VALUES (${placeholders}) RETURNING *`
  const result = await fastify.pg.query<DbRow>(
    sql,
    values
  )
  return result.rows[0]
}

export async function listAtividadesBySala(fastify: FastifyInstance, salaId: string): Promise<DbRow[]> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT
       a.*,
       a.id AS atividade_id,
       sa.id AS sala_atividade_id,
       sa.sala_id,
       sa.ordem,
       sa.ativo
     FROM salas_atividades sa
     JOIN atividades a ON a.id = sa.atividade_id
     WHERE sa.sala_id::text = $1 AND sa.ativo = TRUE
     ORDER BY sa.ordem ASC, sa.criado_em ASC`,
    [salaId]
  )
  return result.rows
}

export async function replaceSalaAtividades(
  fastify: FastifyInstance,
  salaId: string,
  atividadeIds: string[]
): Promise<DbRow[]> {
  const client = await fastify.pg.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM salas_atividades WHERE sala_id::text = $1', [salaId])

    const rows: DbRow[] = []
    for (const [ordem, atividadeId] of atividadeIds.entries()) {
      const result = await client.query<DbRow>(
        `INSERT INTO salas_atividades (sala_id, atividade_id, ordem, ativo)
         VALUES ($1::uuid, $2::uuid, $3, TRUE)
         RETURNING *`,
        [salaId, atividadeId, ordem]
      )
      rows.push(result.rows[0])
    }

    await client.query('COMMIT')
    return rows
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function addAtividadeToSala(
  fastify: FastifyInstance,
  salaId: string,
  atividadeId: string
): Promise<DbRow> {
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO salas_atividades (sala_id, atividade_id, ordem, ativo)
     VALUES (
       $1::uuid,
       $2::uuid,
       COALESCE((SELECT MAX(ordem) + 1 FROM salas_atividades WHERE sala_id::text = $1), 0),
       TRUE
     )
     ON CONFLICT (sala_id, atividade_id) DO UPDATE
     SET ativo = TRUE
     RETURNING *`,
    [salaId, atividadeId]
  )
  return result.rows[0]
}
