import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { toApiRow } from '../../../shared/db/mapper'
import { httpError } from '../../../shared/http/http-error'
import { salaScopedParamSchema } from '../../http-common.schemas'
import { getAvaliacao, evaluateResposta } from '../../submissoes/submissoes.evaluator'
import { submissaoFieldMap } from '../../submissoes/submissoes.mappers'
import { submissaoCreateBodySchema } from '../../submissoes/submissoes.schemas'
import { validateResposta } from '../../submissoes/submissoes.service'
import * as subRepo from '../../submissoes/submissoes.repository'
import * as salasRepo from '../salas.repository'
import * as salasService from '../salas.service'

const salasSubmissoesRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    '/salas/:id/submissoes',
    { schema: { params: salaScopedParamSchema } },
    async (request) => {
      const salaId = request.params.id
      await salasService.getSalaLifecycle(fastify, salaId)
      const participante = await salasService.ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const rows = await subRepo.listSubmissoesForParticipante(fastify, salaId, String(participante.id))
      return rows.map((row) => toApiRow(row, submissaoFieldMap))
    }
  )

  fastify.post(
    '/salas/:id/submissoes',
    {
      schema: {
        params: salaScopedParamSchema,
        body: submissaoCreateBodySchema
      }
    },
    async (request, reply) => {
      const salaId = request.params.id
      const { atividadeId, resposta } = request.body
      await salasService.getSalaLifecycle(fastify, salaId)
      const participante = await salasService.ensureSalaParticipante(fastify, salaId, request.actor.userId)

      const atividade = await subRepo.findAtividadeInSala(fastify, atividadeId, salaId)
      if (!atividade) httpError(404, 'atividade not found in sala')

      const respostaNorm = validateResposta(atividade.tipo, atividade.config_atividade, resposta)
      const avaliacao = getAvaliacao(atividade.config_atividade)
      const avaliacaoResult = evaluateResposta(avaliacao, respostaNorm)
      const config = await salasRepo.selectConfigBySalaId(fastify, salaId)
      const pontuacaoHabilitada = config?.pontuacao_habilitada === true
      const pontuacao = pontuacaoHabilitada ? (avaliacaoResult.pontuacao ?? 1) : null
      const feedback = avaliacaoResult.feedback

      const row = await subRepo.upsertSubmissao(fastify, {
        salaAtividadeId: String(atividade.sala_atividade_id),
        participanteId: String(participante.id),
        respostaJson: JSON.stringify(respostaNorm),
        pontuacao,
        feedbackJson: feedback == null ? null : JSON.stringify(feedback)
      })

      if (pontuacaoHabilitada) {
        await salasRepo.updateParticipantePontuacaoFinal(fastify, String(participante.id))
      }

      return reply.code(201).send(toApiRow(row, submissaoFieldMap))
    }
  )
}

export default salasSubmissoesRoutes
