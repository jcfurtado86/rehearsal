import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import salasAtividadesRoutes from './nested/salas-atividades.routes'
import salasConfiguracaoRoutes from './nested/salas-configuracao.routes'
import salasMensagensRoutes from './nested/salas-mensagens.routes'
import salasParticipantesRoutes from './nested/salas-participantes.routes'
import salasSubmissoesRoutes from './nested/salas-submissoes.routes'

const salasRoutes: FastifyPluginAsyncZod = async (fastify) => {
  await fastify.register(salasAtividadesRoutes)
  await fastify.register(salasParticipantesRoutes)
  await fastify.register(salasSubmissoesRoutes)
  await fastify.register(salasConfiguracaoRoutes)
  await fastify.register(salasMensagensRoutes)
}

export default salasRoutes
