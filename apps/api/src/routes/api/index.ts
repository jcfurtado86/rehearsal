import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import adminCrudRoutes from '../../modules/admin-crud/admin-crud.routes'
import mensagensRoutes from '../../modules/mensagens/mensagens.routes'
import salasRoutes from '../../modules/salas/salas.routes'
import { getHealthStatus } from '../../shared/http/health'

const apiRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get('/health', async (request, reply) => {
    const health = await getHealthStatus(fastify)
    return reply.code(health.statusCode).send(health.payload)
  })

  await fastify.register(salasRoutes)
  await fastify.register(adminCrudRoutes)
  await fastify.register(mensagensRoutes)
}

export default apiRoutes
