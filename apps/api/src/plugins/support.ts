import fp from 'fastify-plugin'
import cors from '@fastify/cors'

export interface SupportPluginOptions {
  // Specify Support plugin options here
}

export default fp<SupportPluginOptions>(async (fastify) => {
  await fastify.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true)
        return
      }

      const configured = (fastify.config.ADMIN_TRUSTED_ORIGINS ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
      const defaults = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:5174',
        'http://127.0.0.1:5174',
        'http://admin.localhost'
      ]
      const allowedOrigins = new Set([...defaults, ...configured])

      cb(null, allowedOrigins.has(origin))
    },
    credentials: true,
    exposedHeaders: ['x-total-count'],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
})
