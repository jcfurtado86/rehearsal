import fp from 'fastify-plugin'
import type { FastifyEnvOptions } from '@fastify/env'
import fastifyEnv  from '@fastify/env'

const schema = {
  type: 'object',
  required: ['DATABASE_URL'],
  properties: {
    DATABASE_URL: {
      type: 'string',
    },
  },
}

const options: FastifyEnvOptions = {
  confKey: 'config',
  schema,
  dotenv: true,
}

export default fp<FastifyEnvOptions>(async (fastify) => {
  fastify.register(fastifyEnv, options).ready((err) => {
    if (err) {
      console.error('Error loading environment variables:', err)
      process.exit(1)
    }
  })
})
