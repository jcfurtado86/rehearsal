import fp from 'fastify-plugin'
import type { FastifyEnvOptions } from '@fastify/env'

declare module 'fastify' {
  interface FastifyInstance {
    config: {
      DATABASE_URL: string,
      INTERNAL_API_TOKEN: string,
    };
  }
}

export const envSchema = {
  type: 'object',
  required: ['DATABASE_URL', 'INTERNAL_API_TOKEN'],
  properties: {
    DATABASE_URL: {
      type: 'string',
    },
    INTERNAL_API_TOKEN: {
      type: 'string',
      minLength: 16,
    },
  },
}

export const EnvOptions: FastifyEnvOptions = {
  confKey: 'config',
  schema: envSchema,
  dotenv: true,
}
