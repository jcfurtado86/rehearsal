import fp from 'fastify-plugin'
import type { FastifyEnvOptions } from '@fastify/env'
import fastifyEnv from '@fastify/env'

declare module 'fastify' {
  interface FastifyInstance {
    config: {
      DATABASE_URL: string,
      BETTER_AUTH_SECRET: string,
    };
  }
}

const schema = {
  type: 'object',
  required: ['DATABASE_URL', 'BETTER_AUTH_SECRET'],
  properties: {
    DATABASE_URL: {
      type: 'string',
    },
    BETTER_AUTH_SECRET: {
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
  await fastify.register(fastifyEnv, options)
})
