import { type FastifyPluginAsync } from 'fastify'
import { getHealthStatus } from '../shared/http/health'

const root: FastifyPluginAsync = async (fastify, opts): Promise<void> => {
  fastify.get('/', async function (request, reply) {
    return { root: true }
  })

  fastify.get('/health', async function (request, reply) {
    const health = await getHealthStatus(fastify)
    return reply.code(health.statusCode).send(health.payload)
  })
}

export default root
