import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { idParamSchema, listQuerySchema } from '../http-common.schemas'
import {
  createMensagemGlobalBodySchema,
  mensagemResponseSchema,
  patchMensagemBodySchema
} from './mensagens.schemas'
import * as mensagensService from './mensagens.service'

const mensagensRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    '/mensagens',
    { schema: { querystring: listQuerySchema } },
    async (request, reply) => {
      return mensagensService.listGlobal(fastify, request.query as Record<string, unknown>, reply)
    }
  )

  fastify.get(
    '/mensagens/:id',
    { schema: { params: idParamSchema } },
    async (request) => {
      return mensagensService.getOne(fastify, request.params.id)
    }
  )

  fastify.post(
    '/mensagens',
    {
      schema: {
        body: createMensagemGlobalBodySchema,
        response: { 201: mensagemResponseSchema }
      }
    },
    async (request, reply) => {
      const data = await mensagensService.createGlobal(fastify, request.actor.userId, request.body)
      return reply.code(201).send(data)
    }
  )

  fastify.patch(
    '/mensagens/:id',
    {
      schema: {
        params: idParamSchema,
        body: patchMensagemBodySchema,
        response: { 200: mensagemResponseSchema }
      }
    },
    async (request) => {
      return mensagensService.patchGlobal(fastify, request.params.id, request.body)
    }
  )

  fastify.delete(
    '/mensagens/:id',
    {
      schema: {
        params: idParamSchema,
        response: { 200: mensagemResponseSchema }
      }
    },
    async (request) => {
      return mensagensService.deleteOne(fastify, request.params.id)
    }
  )
}

export default mensagensRoutes
