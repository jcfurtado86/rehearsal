import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { toApiRow } from '../../shared/db/mapper'
import { salaScopedParamSchema } from '../http-common.schemas'
import { atividadeCreateBodySchema, salaAtividadesReplaceBodySchema } from './atividades.schemas'
import { atividadeFieldMap, salaAtividadeApiFieldMap } from './atividades.mappers'
import * as atividadesService from './atividades.service'

const atividadesRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.post(
    '/salas/:id/atividades',
    {
      schema: {
        params: salaScopedParamSchema,
        body: atividadeCreateBodySchema.default({})
      }
    },
    async (request, reply) => {
      const salaId = request.params.id
      const row = await atividadesService.createAtividadeInSala(fastify, salaId, request.body as Record<string, unknown>)
      return reply.code(201).send(toApiRow(row, atividadeFieldMap))
    }
  )

  fastify.get(
    '/salas/:id/atividades',
    { schema: { params: salaScopedParamSchema } },
    async (request) => {
      const salaId = request.params.id
      const rows = await atividadesService.listAtividadesForSala(fastify, salaId)
      return rows.map((row) => toApiRow(row, salaAtividadeApiFieldMap))
    }
  )

  fastify.put(
    '/salas/:id/atividades',
    {
      schema: {
        params: salaScopedParamSchema,
        body: salaAtividadesReplaceBodySchema
      }
    },
    async (request) => {
      const salaId = request.params.id
      await atividadesService.replaceAtividadesForSala(fastify, salaId, request.body.atividadeIds)
      const rows = await atividadesService.listAtividadesForSala(fastify, salaId)
      return rows.map((row) => toApiRow(row, salaAtividadeApiFieldMap))
    }
  )
}

export default atividadesRoutes
