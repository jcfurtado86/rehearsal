import { test } from 'node:test'
import * as assert from 'node:assert'

import Fastify from 'fastify'
import Support from '../../src/plugins/support'

test('support plugin registers without errors', async (t) => {
  const fastify = Fastify()
  await fastify.register(Support)
  await fastify.ready()

  assert.ok(fastify, 'fastify instance is ready')
  await fastify.close()
})
