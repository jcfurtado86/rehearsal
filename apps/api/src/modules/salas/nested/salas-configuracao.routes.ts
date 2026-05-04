import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import type { DbRow } from '../../../shared/db/mapper'
import { quoteColumn, toApiRow, toDbPayload } from '../../../shared/db/mapper'
import { httpError } from '../../../shared/http/http-error'
import { salaConfiguracaoApiFieldMap, salaConfiguracaoWriteFieldMap } from '../../../shared/domain/sala-configuracao'
import { salaScopedParamSchema } from '../../http-common.schemas'
import { configuracaoWriteBodySchema } from '../salas.schemas'
import * as salasRepo from '../salas.repository'

const salasConfiguracaoRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    '/salas/:id/configuracao',
    { schema: { params: salaScopedParamSchema } },
    async (request) => {
      const salaId = request.params.id
      const row = await salasRepo.selectConfigBySalaId(fastify, salaId)
      if (!row) httpError(404, 'configuracao not found')
      return toApiRow(row, salaConfiguracaoApiFieldMap)
    }
  )

  fastify.post(
    '/salas/:id/configuracao',
    {
      schema: {
        params: salaScopedParamSchema,
        body: configuracaoWriteBodySchema.default({})
      }
    },
    async (request, reply) => {
      const salaId = request.params.id
      const mapped = toDbPayload(request.body, salaConfiguracaoWriteFieldMap)
      mapped.sala_id = salaId

      const columns = Object.keys(mapped)
      const values = Object.values(mapped)
      const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
      const nonKeyUpdates = columns
        .filter((column) => column !== 'sala_id')
        .map((column) => `${quoteColumn(column)} = EXCLUDED.${quoteColumn(column)}`)
      const updates = nonKeyUpdates.length > 0
        ? nonKeyUpdates.join(', ')
        : 'sala_id = EXCLUDED.sala_id'
      const columnList = columns.map(quoteColumn).join(', ')

      const result = await fastify.pg.query<DbRow>(
        `INSERT INTO salas_configuracoes (${columnList}) VALUES (${placeholders})
         ON CONFLICT (sala_id) DO UPDATE SET ${updates}
         RETURNING *`,
        values
      )

      return reply.code(201).send(toApiRow(result.rows[0], salaConfiguracaoApiFieldMap))
    }
  )

  fastify.patch(
    '/salas/:id/configuracao',
    {
      schema: {
        params: salaScopedParamSchema,
        body: configuracaoWriteBodySchema.default({})
      }
    },
    async (request) => {
      const salaId = request.params.id
      const mapped = toDbPayload(request.body, salaConfiguracaoWriteFieldMap)
      const columns = Object.keys(mapped)
      if (columns.length === 0) {
        const unchanged = await salasRepo.selectConfigBySalaId(fastify, salaId)
        if (!unchanged) httpError(404, 'configuracao not found')
        return toApiRow(unchanged, salaConfiguracaoApiFieldMap)
      }

      const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
      const values = [...Object.values(mapped), salaId]
      const result = await fastify.pg.query<DbRow>(
        `UPDATE salas_configuracoes SET ${assignments} WHERE sala_id::text = $${values.length} RETURNING *`,
        values
      )
      if (result.rows.length === 0) httpError(404, 'configuracao not found')

      return toApiRow(result.rows[0], salaConfiguracaoApiFieldMap)
    }
  )

  fastify.delete(
    '/salas/:id/configuracao',
    { schema: { params: salaScopedParamSchema } },
    async (request) => {
      const salaId = request.params.id
      const result = await fastify.pg.query<DbRow>(
        'DELETE FROM salas_configuracoes WHERE sala_id::text = $1 RETURNING *',
        [salaId]
      )
      if (result.rows.length === 0) httpError(404, 'configuracao not found')

      return toApiRow(result.rows[0], salaConfiguracaoApiFieldMap)
    }
  )
}

export default salasConfiguracaoRoutes
