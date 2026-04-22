import { betterAuth } from 'better-auth'
import { admin, testUtils } from 'better-auth/plugins'
import { getTestPgPool } from './pglite'

export async function buildAuthTest() {
  process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-secret'
  process.env.BETTER_AUTH_URL = process.env.BETTER_AUTH_URL ?? 'http://localhost'

  const pool = await getTestPgPool()

  return betterAuth({
    database: pool as any,
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: {
      enabled: true
    },
    user: {
      additionalFields: {
        role: {
          type: ['user', 'admin'],
          required: true,
          defaultValue: 'user',
          input: false
        }
      }
    },
    plugins: [admin(), testUtils()]
  })
}
