import fp from 'fastify-plugin'
import type { FastifyPluginAsync } from 'fastify'

const PUBLIC_PREFIXES = ['/documentation', '/health', '/api/health']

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

    const configured = (fastify.config.ADMIN_TRUSTED_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
    const defaults = ['http://localhost:5174', 'http://127.0.0.1:5174', 'http://admin.localhost']
    const allowedOrigins = [...defaults, ...configured]
    const origin = typeof request.headers.origin === 'string' ? request.headers.origin : ''
    const host = typeof request.headers.host === 'string' ? request.headers.host.trim() : ''
    const adminOrigins = new Set(allowedOrigins)
    const adminHosts = new Set(
      allowedOrigins
        .map((value) => {
          try {
            return new URL(value).host
          } catch {
            return ''
          }
        })
        .filter(Boolean)
    )

    if ((origin && adminOrigins.has(origin)) || (host && adminHosts.has(host))) {
      request.actor = { userId: 'admin-panel', role: 'admin' }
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
