import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import adminCrudRoutes from '../../modules/admin-crud/admin-crud.routes'
import mensagensRoutes from '../../modules/mensagens/mensagens.routes'
import salasRoutes from '../../modules/salas/salas.routes'

const apiRoutes: FastifyPluginAsyncZod = async (fastify) => {
  await fastify.register(salasRoutes)
  await fastify.register(adminCrudRoutes)
  await fastify.register(mensagensRoutes)
}

export default apiRoutes
