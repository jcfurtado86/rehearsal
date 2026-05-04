import fp from 'fastify-plugin'
import cors from '@fastify/cors'

export interface SupportPluginOptions {
  // Specify Support plugin options here
}

/**
 * The internal API is intended to be reachable only from BFF processes inside
 * the container network, so cross-origin browser sessions are not part of the
 * threat model here. We still register CORS for the documentation routes and
 * for any orchestrators that probe `/health` style endpoints from another host.
 */
export default fp<SupportPluginOptions>(async (fastify) => {
  await fastify.register(cors, {
    origin: false,
    credentials: false,
    exposedHeaders: ['x-total-count'],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
})
