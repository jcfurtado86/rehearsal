import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'
import { quoteColumn, toDbPayload } from '../../shared/db/mapper'
import * as repo from './atividades.repository'

export async function createAtividadeInSala(
  fastify: FastifyInstance,
  salaId: string,
  body: Record<string, unknown>
): Promise<DbRow> {
  const mapped = toDbPayload(body, {
    titulo: 'titulo',
    tipo: 'tipo',
    configAtividade: 'config_atividade'
  })

  const columns = Object.keys(mapped)
  const values = Object.values(mapped)
  const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
  const columnList = columns.map(quoteColumn).join(', ')

  const atividade = await repo.insertAtividade(fastify, { columnList, placeholders, values })
  await repo.addAtividadeToSala(fastify, salaId, String(atividade.id))
  return atividade
}

export async function listAtividadesForSala(fastify: FastifyInstance, salaId: string): Promise<DbRow[]> {
  return repo.listAtividadesBySala(fastify, salaId)
}

export async function replaceAtividadesForSala(
  fastify: FastifyInstance,
  salaId: string,
  atividadeIds: string[]
): Promise<DbRow[]> {
  return repo.replaceSalaAtividades(fastify, salaId, [...new Set(atividadeIds)])
}
