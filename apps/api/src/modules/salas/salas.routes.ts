import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { httpError } from '../../shared/http/http-error'
import salasAtividadesRoutes from './nested/salas-atividades.routes'
import salasConfiguracaoRoutes from './nested/salas-configuracao.routes'
import salasMensagensRoutes from './nested/salas-mensagens.routes'
import salasParticipantesRoutes from './nested/salas-participantes.routes'
import salasSubmissoesRoutes from './nested/salas-submissoes.routes'
import * as salasService from './salas.service'

const resolveQuerySchema = z.object({
  codigo: z.string().min(1)
})

const salasRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get(
    '/salas/resolve',
    { schema: { querystring: resolveQuerySchema } },
    async (request) => {
      const { codigo } = request.query as z.infer<typeof resolveQuerySchema>
      const sala = await salasService.getSalaByCodigoConvite(fastify, codigo)
      if (!sala) httpError(404, 'sala not found')
      return sala
    }
  )

  await fastify.register(salasAtividadesRoutes)
  await fastify.register(salasParticipantesRoutes)
  await fastify.register(salasSubmissoesRoutes)
  await fastify.register(salasConfiguracaoRoutes)
  await fastify.register(salasMensagensRoutes)
}

export default salasRoutes
