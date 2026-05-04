import type { FastifyInstance } from 'fastify'
import type { DbRow } from '../../shared/db/mapper'
import { quoteColumn, toDbPayload } from '../../shared/db/mapper'
import { atividadeFieldMap } from './atividades.mappers'
import * as repo from './atividades.repository'

export async function createAtividadeInSala(
  fastify: FastifyInstance,
  salaId: string,
  body: Record<string, unknown>
): Promise<DbRow> {
  const mapped = toDbPayload(body, {
    titulo: 'titulo',
    tipo: 'tipo',
    ordem: 'ordem',
    configAtividade: 'config_atividade'
  })
  mapped.sala_id = salaId

  const columns = Object.keys(mapped)
  const values = Object.values(mapped)
  const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
  const columnList = columns.map(quoteColumn).join(', ')

  return repo.insertAtividade(fastify, { columnList, placeholders, values })
}

export async function listAtividadesForSala(fastify: FastifyInstance, salaId: string): Promise<DbRow[]> {
  return repo.listAtividadesBySala(fastify, salaId)
}
