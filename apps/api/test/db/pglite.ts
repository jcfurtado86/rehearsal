import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { pg_uuidv7 } from '@electric-sql/pglite/pg_uuidv7'

let db: PGlite | null = null
let pool: PGlitePool | null = null

function getSchemaPath() {
  return join(process.cwd(), 'src', 'db', 'schema.sql')
}

export async function getTestDb() {
  if (!db) {
    db = new PGlite({
      extensions: {
        pg_uuidv7
      }
    })
  }
  return db
}

export async function getTestPgPool() {
  if (!pool) {
    pool = new PGlitePool(await getTestDb())
  }
  return pool
}

export async function resetTestDbSchema() {
  const pg = await getTestDb()
  const schemaSql = await readFile(getSchemaPath(), 'utf8')
  await pg.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  await pg.exec('CREATE EXTENSION IF NOT EXISTS pg_uuidv7;')
  await pg.exec(`
    CREATE OR REPLACE FUNCTION uuidv7() RETURNS uuid AS $$
      SELECT uuid_generate_v7();
    $$ LANGUAGE SQL VOLATILE;
  `)
  await pg.exec(schemaSql)
  return pg
}

export async function closeTestDb() {
  if (db) {
    await db.close()
    db = null
  }
  pool = null
}

class PGlitePool {
  constructor(private readonly client: PGlite) {}

  async query(text: string, values?: unknown[]) {
    const result = await this.client.query(text, values as any[])
    const rows = (result as any).rows ?? []
    const affected = (result as any).affectedRows
    const rowCount =
      typeof affected === "number" && affected > 0
        ? affected
        : rows.length
    return { rows, rowCount }
  }

  async connect() {
    return {
      query: (text: string, values?: unknown[]) => this.query(text, values),
      release: () => {}
    }
  }

  async end() {}
}
