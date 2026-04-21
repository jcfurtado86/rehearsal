import fp from 'fastify-plugin'
import type { FastifyEnvOptions } from '@fastify/env'

declare module 'fastify' {
  interface FastifyInstance {
    config: {
      DATABASE_URL: string,
      BETTER_AUTH_SECRET: string,
    };
  }
}

export const envSchema = {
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

export const EnvOptions: FastifyEnvOptions = {
  confKey: 'config',
  schema: envSchema,
  dotenv: true,
}
