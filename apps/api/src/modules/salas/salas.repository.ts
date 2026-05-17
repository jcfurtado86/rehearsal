import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'

export async function selectSalaLifecycleRow(
  fastify: FastifyInstance,
  salaId: string
): Promise<{ id: string; dono_id: string; ativo: boolean; duracao_minutos: number | null; codigo_convite: string | null } | null> {
  const salaResult = await fastify.pg.query<{
    id: string
    dono_id: string
    ativo: boolean
    duracao_minutos: number | null
    codigo_convite: string | null
  }>(
    `SELECT id::text, dono_id, ativo, duracao_minutos, codigo_convite
     FROM salas
     WHERE id::text = $1 OR codigo_convite = $1`,
    [salaId]
  )
  if (salaResult.rows.length === 0) return null
  return salaResult.rows[0]
}

export async function selectSalaByCodigoConvite(
  fastify: FastifyInstance,
  codigo: string
): Promise<{ id: string; nome: string; dono_id: string; ativo: boolean; duracao_minutos: number | null; codigo_convite: string | null } | null> {
  const result = await fastify.pg.query<{
    id: string
    nome: string
    dono_id: string
    ativo: boolean
    duracao_minutos: number | null
    codigo_convite: string | null
  }>(
    `SELECT id::text, nome, dono_id, ativo, duracao_minutos, codigo_convite
     FROM salas
     WHERE codigo_convite = $1`,
    [codigo]
  )
  if (result.rows.length === 0) return null
  return result.rows[0]
}

export async function upsertParticipante(
  fastify: FastifyInstance,
  salaId: string,
  usuarioId: string
): Promise<DbRow> {
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO salas_participantes (sala_id, usuario_id)
     VALUES ($1::uuid, $2)
     ON CONFLICT (sala_id, usuario_id) DO UPDATE SET usuario_id = EXCLUDED.usuario_id
     RETURNING id, sala_id, usuario_id, pontuacao_final, entrou_em, concluido_em, atualizado_em`,
    [salaId, usuarioId]
  )
  return result.rows[0]
}

export async function updateParticipanteConcluidoEm(
  fastify: FastifyInstance,
  participanteId: string
): Promise<DbRow> {
  const result = await fastify.pg.query<DbRow>(
    `UPDATE salas_participantes
     SET concluido_em = COALESCE(concluido_em, NOW())
     WHERE id::text = $1
     RETURNING id, sala_id, usuario_id, pontuacao_final, entrou_em, concluido_em, atualizado_em`,
    [participanteId]
  )
  return result.rows[0]
}

export async function updateParticipantePontuacaoFinal(
  fastify: FastifyInstance,
  participanteId: string
): Promise<DbRow> {
  const result = await fastify.pg.query<DbRow>(
    `UPDATE salas_participantes
     SET pontuacao_final = (
       SELECT COALESCE(SUM(pontuacao), 0)
       FROM atividades_submissoes
       WHERE participante_id::text = $1
     )
     WHERE id::text = $1
     RETURNING id, sala_id, usuario_id, pontuacao_final, entrou_em, concluido_em, atualizado_em`,
    [participanteId]
  )
  return result.rows[0]
}

export async function selectConfigBySalaId(fastify: FastifyInstance, salaId: string): Promise<DbRow | null> {
  const result = await fastify.pg.query<DbRow>('SELECT * FROM salas_configuracoes WHERE sala_id::text = $1', [salaId])
  if (result.rows.length === 0) return null
  return result.rows[0]
}
