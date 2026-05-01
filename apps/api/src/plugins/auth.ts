import fp from 'fastify-plugin'
import { auth as sharedAuth } from '../shared/auth';
import { betterAuth } from 'better-auth';
import { admin } from 'better-auth/plugins/admin';

const DEFAULT_AUTH_USER = {
  name: 'Talkora Admin',
  email: 'admin@talkora.local',
  password: 'Admin123456!'
} as const
const DEFAULT_WEB_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'] as const

function getTrustedOrigins() {
  const configuredOrigins = (process.env.WEB_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  return Array.from(new Set([...DEFAULT_WEB_ORIGINS, ...configuredOrigins]))
}

declare module 'fastify' {
  export interface FastifyInstance {
    auth: typeof sharedAuth
  }
}

async function ensureDefaultAuthUser(appAuth: typeof sharedAuth) {
  const host = new URL(process.env.BETTER_AUTH_URL ?? 'http://localhost:3001').host
  const headers = new Headers({ host })

  try {
    await appAuth.api.signUpEmail({
      body: DEFAULT_AUTH_USER,
      headers
    })
  } catch {
    // User already exists or cannot be recreated now; login still works if present.
  }
}

export default fp(async (fastify) => {
  const auth = betterAuth({
    database: fastify.pg.pool,
    secret: fastify.config.BETTER_AUTH_SECRET,
    trustedOrigins: getTrustedOrigins(),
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

  await ensureDefaultAuthUser(auth)

  fastify.decorate('auth', auth)
}, {
  name: 'auth',
  dependencies: ['@fastify/postgres', '@fastify/env']
})
