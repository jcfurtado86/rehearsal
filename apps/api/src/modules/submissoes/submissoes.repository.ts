import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'

export async function listSubmissoesForParticipante(
  fastify: FastifyInstance,
  salaId: string,
  participanteId: string
): Promise<DbRow[]> {
  const result = await fastify.pg.query<DbRow>(
    `SELECT s.*
     FROM atividades_submissoes s
     JOIN atividades a ON a.id = s.atividade_id
     WHERE a.sala_id::text = $1 AND s.participante_id::text = $2
     ORDER BY a.ordem ASC, s.submetido_em ASC`,
    [salaId, participanteId]
  )
  return result.rows
}

export async function upsertSubmissao(
  fastify: FastifyInstance,
  params: {
    atividadeId: string
    participanteId: string
    respostaJson: string
    pontuacao: number | null
    feedbackJson: string | null
  }
): Promise<DbRow> {
  const { atividadeId, participanteId, respostaJson, pontuacao, feedbackJson } = params
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO atividades_submissoes (atividade_id, participante_id, resposta, pontuacao, feedback, submetido_em)
     VALUES ($1::uuid, $2::uuid, $3::jsonb, $4, $5::jsonb, NOW())
     ON CONFLICT (atividade_id, participante_id) DO UPDATE
     SET resposta = EXCLUDED.resposta,
         pontuacao = EXCLUDED.pontuacao,
         feedback = EXCLUDED.feedback,
         submetido_em = EXCLUDED.submetido_em
     RETURNING *`,
    [atividadeId, participanteId, respostaJson, pontuacao, feedbackJson]
  )
  return result.rows[0]
}

export async function findAtividadeInSala(
  fastify: FastifyInstance,
  atividadeId: string,
  salaId: string
): Promise<DbRow | null> {
  const atividadeResult = await fastify.pg.query<DbRow>(
    `SELECT id, sala_id, tipo, config_atividade
     FROM atividades
     WHERE id::text = $1 AND sala_id::text = $2`,
    [atividadeId, salaId]
  )
  if (atividadeResult.rows.length === 0) return null
  return atividadeResult.rows[0]
}
