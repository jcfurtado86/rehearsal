import fp from 'fastify-plugin'
import type { FastifyPluginAsync } from 'fastify'

/**
 * Auth boundary for the private API.
 *
 * The Fastify API is intended to be reachable only from the internal container
 * network (web / admin BFFs). Defense in depth requires every request to carry
 * a shared internal token plus the actor identity that the BFF resolved from
 * Better Auth on its own origin. The API trusts the actor headers because only
 * the BFF can present a valid token.
 */
const PUBLIC_PREFIXES = ['/documentation', '/health']

declare module 'fastify' {
  export interface FastifyRequest {
    actor: {
      userId: string
      role: string
    }
  }
}

const internalAuthPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('onRequest', async (request, reply) => {
    if (request.url === '/' || PUBLIC_PREFIXES.some((prefix) => request.url.startsWith(prefix))) {
      return
    }

    const expected = `Bearer ${fastify.config.INTERNAL_API_TOKEN}`
    const received = request.headers.authorization
    if (!received || received !== expected) {
      return reply.code(401).send({ error: 'unauthorized internal API call' })
    }

    const rawUserId = request.headers['x-actor-user-id']
    const userId = typeof rawUserId === 'string' ? rawUserId.trim() : ''
    if (!userId) {
      return reply.code(401).send({ error: 'missing actor user' })
    }

    const rawRole = request.headers['x-actor-role']
    const role = typeof rawRole === 'string' && rawRole.trim().length > 0 ? rawRole.trim() : 'user'

    request.actor = { userId, role }
  })
}

export default fp(internalAuthPlugin, {
  name: 'internal-auth',
  dependencies: ['@fastify/env']
})
