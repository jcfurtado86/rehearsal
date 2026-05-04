import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { toApiRow } from '../../../shared/db/mapper'
import { salaScopedParamSchema } from '../../http-common.schemas'
import { participanteFieldMap } from '../salas.mappers'
import { participanteWithDeadlineResponseSchema } from '../salas.schemas'
import * as salasService from '../salas.service'
import * as salasRepo from '../salas.repository'

const salasParticipantesRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.post(
    '/salas/:id/participantes/concluir',
    { schema: { params: salaScopedParamSchema } },
    async (request) => {
      const salaId = request.params.id
      await salasService.getSalaLifecycle(fastify, salaId)
      const participante = await salasService.ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const result = await salasRepo.updateParticipanteConcluidoEm(fastify, String(participante.id))
      return toApiRow(result, participanteFieldMap)
    }
  )

  fastify.post(
    '/salas/:id/participantes',
    {
      schema: {
        params: salaScopedParamSchema,
        response: { 201: participanteWithDeadlineResponseSchema }
      }
    },
    async (request, reply) => {
      const salaId = request.params.id
      const sala = await salasService.getSalaLifecycle(fastify, salaId)
      const participante = await salasService.ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const deadlineMs = salasService.deadlineFromParticipante(participante, sala.duracaoMinutos)
      if (deadlineMs != null && Date.now() >= deadlineMs && !participante.concluido_em) {
        await salasRepo.forceConcluidoIfDeadlinePassed(fastify, String(participante.id))
        participante.concluido_em = new Date().toISOString()
      }

      const body = {
        ...toApiRow(participante, participanteFieldMap),
        deadlineEm: deadlineMs == null ? null : new Date(deadlineMs).toISOString()
      }
      return reply.code(201).send(body as z.infer<typeof participanteWithDeadlineResponseSchema>)
    }
  )
}

export default salasParticipantesRoutes
