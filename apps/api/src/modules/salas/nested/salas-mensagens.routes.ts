import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { salaScopedParamSchema } from '../../http-common.schemas'
import { createMensagemNestedBodySchema, mensagemResponseSchema } from '../../mensagens/mensagens.schemas'
import * as mensagensService from '../../mensagens/mensagens.service'

const salasMensagensRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    '/salas/:id/mensagens',
    {
      schema: {
        params: salaScopedParamSchema,
        response: { 200: z.array(mensagemResponseSchema) }
      }
    },
    async (request) => {
      const salaId = request.params.id
      return mensagensService.listForSala(fastify, salaId)
    }
  )

  fastify.post(
    '/salas/:id/mensagens',
    {
      schema: {
        params: salaScopedParamSchema,
        body: createMensagemNestedBodySchema,
        response: { 201: mensagemResponseSchema }
      }
    },
    async (request, reply) => {
      const salaId = request.params.id
      const data = await mensagensService.createInSala(fastify, salaId, request.actor.userId, request.body)
      return reply.code(201).send(data)
    }
  )
}

export default salasMensagensRoutes
