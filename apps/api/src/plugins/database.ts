import fp from 'fastify-plugin'
import type { FastifyPostgresRouteOptions } from '@fastify/postgres'
import fastifyPostgres from '@fastify/postgres'

export default fp<FastifyPostgresRouteOptions>(async (fastify) => {
  fastify.register(fastifyPostgres, {
    connectionString: fastify.config.DATABASE_URL,
  }).ready((err) => {
    if (err) {
      console.error('Error loading database connection:', err)
      process.exit(1)
    }
  })
})
