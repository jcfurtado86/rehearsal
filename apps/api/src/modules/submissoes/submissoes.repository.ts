import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'

export async function listSubmissoesForParticipante(
  fastify: FastifyInstance,
  salaId: string,
  participanteId: string
): Promise<DbRow[]> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT s.*, sa.atividade_id
     FROM atividades_submissoes s
     JOIN salas_atividades sa ON sa.id = s.sala_atividade_id
     WHERE sa.sala_id::text = $1 AND s.participante_id::text = $2
     ORDER BY sa.ordem ASC, s.submetido_em ASC`,
    [salaId, participanteId]
  )
  return result.rows
}

export async function upsertSubmissao(
  fastify: FastifyInstance,
  params: {
    salaAtividadeId: string
    participanteId: string
    respostaJson: string
    pontuacao: number | null
    feedbackJson: string | null
  }
): Promise<DbRow> {
  const { salaAtividadeId, participanteId, respostaJson, pontuacao, feedbackJson } = params
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO atividades_submissoes (sala_atividade_id, participante_id, resposta, pontuacao, feedback, submetido_em)
     VALUES ($1::uuid, $2::uuid, $3::jsonb, $4, $5::jsonb, NOW())
     ON CONFLICT (sala_atividade_id, participante_id) DO UPDATE
     SET resposta = EXCLUDED.resposta,
         pontuacao = EXCLUDED.pontuacao,
         feedback = EXCLUDED.feedback,
         submetido_em = EXCLUDED.submetido_em
     RETURNING *,
       (SELECT atividade_id FROM salas_atividades WHERE id = $1::uuid) AS atividade_id`,
    [salaAtividadeId, participanteId, respostaJson, pontuacao, feedbackJson]
  )
  return result.rows[0]
}

export async function findAtividadeInSala(
  fastify: FastifyInstance,
  atividadeId: string,
  salaId: string
): Promise<DbRow | null> {
  const atividadeResult = await fastify.pg.query<DbRow>(
    `SELECT a.id, a.tipo, a.config_atividade, sa.id AS sala_atividade_id, sa.sala_id
     FROM salas_atividades sa
     JOIN atividades a ON a.id = sa.atividade_id
     WHERE a.id::text = $1 AND sa.sala_id::text = $2 AND sa.ativo = TRUE`,
    [atividadeId, salaId]
  )
  if (atividadeResult.rows.length === 0) return null
  return atividadeResult.rows[0]
}
