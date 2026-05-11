import type { FastifyInstance } from 'fastify'
import { httpError } from '../../shared/http/http-error'
import type { DbRow } from '../../shared/db/mapper'
import * as repo from './salas.repository'

export async function getSalaLifecycle(
  fastify: FastifyInstance,
  salaId: string
): Promise<{ id: string; donoId: string; ativo: boolean; duracaoMinutos: number | null }> {
  const row = await repo.selectSalaLifecycleRow(fastify, salaId)
  if (!row) httpError(404, 'sala not found')
  if (!row.ativo) httpError(403, 'sala is not active')
  return { id: row.id, donoId: row.dono_id, ativo: row.ativo, duracaoMinutos: row.duracao_minutos }
}

export async function getSalaByCodigoConvite(
  fastify: FastifyInstance,
  codigo: string
): Promise<{ id: string; nome: string; donoId: string; ativo: boolean; duracaoMinutos: number | null; codigoConvite: string | null } | null> {
  const row = await repo.selectSalaByCodigoConvite(fastify, codigo)
  if (!row) return null
  return {
    id: row.id,
    nome: row.nome,
    donoId: row.dono_id,
    ativo: row.ativo,
    duracaoMinutos: row.duracao_minutos,
    codigoConvite: row.codigo_convite
  }
}

export async function ensureSalaParticipante(
  fastify: FastifyInstance,
  salaId: string,
  usuarioId: string
): Promise<DbRow> {
  return repo.upsertParticipante(fastify, salaId, usuarioId)
}

export function deadlineFromParticipante(participante: DbRow, duracaoMinutos: number | null): number | null {
  if (duracaoMinutos == null) return null
  const entrouEmMs = new Date(String(participante.entrou_em)).getTime()
  if (Number.isNaN(entrouEmMs)) return null
  return entrouEmMs + duracaoMinutos * 60 * 1000
}

export async function assertSalaOpenForParticipante(
  fastify: FastifyInstance,
  participante: DbRow,
  duracaoMinutos: number | null
) {
  if (participante.concluido_em) httpError(403, 'sala interaction is finished')
  const deadlineMs = deadlineFromParticipante(participante, duracaoMinutos)
  if (deadlineMs != null && Date.now() >= deadlineMs) {
    await repo.forceConcluidoIfDeadlinePassed(fastify, String(participante.id))
    httpError(403, 'sala interaction time has expired')
  }
}
