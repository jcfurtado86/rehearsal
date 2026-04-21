import fp from 'fastify-plugin'
import { auth } from '../shared/auth';
import { betterAuth } from 'better-auth/minimal';
import { Pool } from 'pg';
import { admin } from 'better-auth/plugins/admin';

declare module 'fastify' {
  interface FastifyInstance {
    auth: typeof auth
  }
}

export default fp(async (fastify) => {
  const auth = betterAuth({
    database: fastify.pg.pool,
    secret: fastify.config.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true
    },
    user: {
      additionalFields: {
        role: {
          type: ["user", "admin"],
          required: true,
          defaultValue: "user",
          input: false, // don't allow user to set role
        },
      },
    },
    plugins: [admin()]
  });


  fastify.decorate('auth', auth)
}, {
  name: 'auth',
  // 4. Ensure @fastify/postgres and your env are ready first
  dependencies: ['@fastify/postgres', 'env']
})
