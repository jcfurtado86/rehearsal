import fp from 'fastify-plugin'
import type { FastifyPluginAsync } from 'fastify'
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod'
import { HttpError } from '../shared/http/http-error'

/** Register after @fastify/sensible (use `zz-error-handler` re-export so autoload order stays last). */
const errorHandlerPlugin: FastifyPluginAsync = async (app) => {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({ message: error.message })
    }

    if ((error as NodeJS.ErrnoException).code === 'ECONNREFUSED') {
      request.log.error(error)
      return reply.code(503).send({ message: 'Database is unavailable' })
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
      const first = error.validation[0]
      const msg = first?.message ?? 'Request validation failed'
      return reply.code(400).send({ message: msg })
    }

    request.log.error(error)
    return reply.code(500).send({ message: 'Internal server error' })
  })
}

export default fp(errorHandlerPlugin, {
  name: 'error-handler'
})
