import fp from 'fastify-plugin'
import type { FastifyPostgresRouteOptions } from '@fastify/postgres'
import fastifyPostgres from '@fastify/postgres'

export default fp<FastifyPostgresRouteOptions>(async (fastify) => {
  await fastify.register(fastifyPostgres, {
    connectionString: fastify.config.DATABASE_URL,
  })
}, {
  name: '@fastify/postgres',
  dependencies: ['@fastify/env']
})
