import type { FastifyInstance } from 'fastify'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { httpError } from '../../shared/http/http-error'
import type { DbRow, FieldMap } from '../../shared/db/mapper'
import { quoteColumn, quoteTable, toApiRow, toDbPayload } from '../../shared/db/mapper'
import { normalizeIdsFromQuery, parseRefineListPagination } from '../../shared/http/pagination'
import { salaConfiguracaoApiFieldMap } from '../../shared/domain/sala-configuracao'
import { submissaoFieldMap } from '../submissoes/submissoes.mappers'
import { idParamSchema, listQuerySchema } from '../http-common.schemas'

const SEED_ADMIN_EMAIL = 'admin@talkora.local'

async function resolveAdminUserId(fastify: FastifyInstance): Promise<string> {
  const result = await fastify.pg.query<{ id: string }>(
    `SELECT id::text AS id FROM "user" WHERE email = $1 LIMIT 1`,
    [SEED_ADMIN_EMAIL]
  )
  if (result.rows.length === 0) throw new Error(`Seed admin user (${SEED_ADMIN_EMAIL}) not found`)
  return result.rows[0].id
}

type CreateDefaultResolver = (fastify: FastifyInstance) => Promise<unknown>

type CrudResourceConfig = {
  resource: string
  table: string
  idColumn?: string
  fieldMap: FieldMap
  sortableColumns: string[]
  defaultSortColumn: string
  createFieldDefaults?: Record<string, CreateDefaultResolver>
  readOnly?: boolean
}

const crudBodySchema = z.record(z.string(), z.unknown()).default({})

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])
const MODEL_EXTENSIONS = new Set(['.glb', '.gltf'])

function scanPublicDir(subpath: string, extensions: Set<string>): { path: string; nome: string }[] {
  const dir = join(__dirname, '..', '..', '..', 'public', subpath)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => extensions.has(f.toLowerCase().slice(f.lastIndexOf('.'))))
    .sort()
    .map((f) => ({
      path: `/assets/${subpath}/${f}`,
      nome: f.replace(/\.[^.]+$/, ''),
    }))
}

const resources: CrudResourceConfig[] = [
  {
    resource: 'salas',
    table: 'salas',
    fieldMap: {
      donoId: 'dono_id',
      nome: 'nome',
      codigoConvite: 'codigo_convite',
      duracaoMinutos: 'duracao_minutos',
      pausada: 'pausada',
      ativo: 'ativo'
    },
    sortableColumns: ['id', 'nome', 'codigo_convite', 'duracao_minutos', 'pausada', 'ativo', 'criado_em', 'atualizado_em'],
    defaultSortColumn: 'criado_em',
    createFieldDefaults: {
      dono_id: (fastify) => resolveAdminUserId(fastify)
    }
  },
  {
    resource: 'configuracao',
    table: 'salas_configuracoes',
    idColumn: 'sala_id',
    fieldMap: salaConfiguracaoApiFieldMap,
    sortableColumns: ['sala_id', 'avatar_id', 'criado_em', 'atualizado_em'],
    defaultSortColumn: 'criado_em'
  },
  {
    resource: 'avatares',
    table: 'avatares',
    fieldMap: {
      nome: 'nome',
      nomeModelo: 'nome_modelo',
      descricao: 'descricao'
    },
    sortableColumns: ['id', 'nome', 'nome_modelo', 'criado_em', 'atualizado_em'],
    defaultSortColumn: 'criado_em'
  },
  {
    resource: 'atividades',
    table: 'atividades',
    fieldMap: {
      titulo: 'titulo',
      tipo: 'tipo',
      configAtividade: 'config_atividade'
    },
    sortableColumns: ['id', 'titulo', 'tipo', 'criado_em', 'atualizado_em'],
    defaultSortColumn: 'criado_em'
  },
  {
    resource: 'salas_atividades',
    table: 'salas_atividades',
    fieldMap: {
      salaId: 'sala_id',
      atividadeId: 'atividade_id',
      ordem: 'ordem',
      ativo: 'ativo'
    },
    sortableColumns: ['id', 'sala_id', 'atividade_id', 'ordem', 'ativo', 'criado_em', 'atualizado_em'],
    defaultSortColumn: 'ordem'
  },
  {
    resource: 'convites',
    table: 'salas_convites',
    fieldMap: {
      salaId: 'sala_id',
      criadoPorId: 'criado_por_id',
      tokenHash: 'token_hash',
      descricao: 'descricao',
      maxUsos: 'max_usos',
      usosRealizados: 'usos_realizados',
      expiraEm: 'expira_em',
      revogadoEm: 'revogado_em',
      ativo: 'ativo'
    },
    sortableColumns: ['id', 'sala_id', 'criado_por_id', 'ativo', 'criado_em', 'atualizado_em', 'expira_em'],
    defaultSortColumn: 'criado_em'
  },
  {
    resource: 'participantes',
    table: 'salas_participantes',
    fieldMap: {
      salaId: 'sala_id',
      usuarioId: 'usuario_id',
      pontuacaoFinal: 'pontuacao_final',
      entrouEm: 'entrou_em',
      concluidoEm: 'concluido_em'
    },
    sortableColumns: ['id', 'sala_id', 'usuario_id', 'entrou_em', 'concluido_em', 'atualizado_em'],
    defaultSortColumn: 'entrou_em'
  },
  {
    resource: 'submissoes',
    table: 'atividades_submissoes',
    fieldMap: submissaoFieldMap,
    sortableColumns: ['id', 'sala_atividade_id', 'participante_id', 'submetido_em', 'pontuacao'],
    defaultSortColumn: 'submetido_em'
  },
  {
    resource: 'usuarios',
    table: 'user',
    idColumn: 'id',
    fieldMap: {
      name: 'name',
      email: 'email',
      role: 'role'
    },
    sortableColumns: ['id', 'name', 'email', 'role', 'createdAt', 'updatedAt'],
    defaultSortColumn: 'name',
    readOnly: true
  }
]

const adminCrudRoutes: FastifyPluginAsyncZod = async (fastify) => {
  fastify.get('/backgrounds', async () => {
    return scanPublicDir('backgrounds', IMAGE_EXTENSIONS)
  })

  fastify.get('/models', async () => {
    return scanPublicDir('models', MODEL_EXTENSIONS)
  })

  for (const config of resources) {
    const { resource, table, idColumn = 'id', fieldMap, sortableColumns, defaultSortColumn, readOnly = false } = config
    const quotedTable = quoteTable(table)

    fastify.get(
      `/${resource}`,
      { schema: { querystring: listQuerySchema.passthrough() } },
      async (request, reply) => {
        const query = request.query as Record<string, unknown>
        const ids = normalizeIdsFromQuery(query)

        const whereValues: unknown[] = []
        const whereParts: string[] = []

        if (ids.length > 0) {
          whereValues.push(ids)
          whereParts.push(`${quoteColumn(idColumn)}::text = ANY($${whereValues.length}::text[])`)
        }

        for (const [apiField, dbColumn] of Object.entries(fieldMap)) {
          const raw = query[apiField]
          if (raw !== undefined && raw !== null && String(raw).length > 0) {
            whereValues.push(String(raw))
            whereParts.push(`${quoteColumn(dbColumn)}::text = $${whereValues.length}`)
          }
        }

        const whereClause = whereParts.length > 0 ? ` WHERE ${whereParts.join(' AND ')}` : ''

        if (ids.length > 0 && whereParts.length === 1) {
          const manyResult = await fastify.pg.query<DbRow>(
            `SELECT * FROM ${quotedTable}${whereClause}`,
            whereValues
          )
          return manyResult.rows.map((row) => toApiRow(row, fieldMap))
        }

        const { limit, offset } = parseRefineListPagination(query)
        const sort = typeof query._sort === 'string' ? query._sort : undefined
        const order = typeof query._order === 'string' ? query._order : undefined
        const sortColumn = sortableColumns.includes(sort ?? '') ? (sort as string) : defaultSortColumn
        const sortDirection = order?.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

        const countResult = await fastify.pg.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM ${quotedTable}${whereClause}`,
          whereValues
        )
        const total = Number.parseInt(countResult.rows[0]?.count ?? '0', 10)

        const listValues = [...whereValues]
        let listSql = `SELECT * FROM ${quotedTable}${whereClause} ORDER BY ${quoteColumn(sortColumn)} ${sortDirection}`
        if (limit !== undefined && limit > 0) {
          listValues.push(limit)
          listSql += ` LIMIT $${listValues.length}`
        }
        if (offset > 0) {
          listValues.push(offset)
          listSql += ` OFFSET $${listValues.length}`
        }

        const listResult = await fastify.pg.query<DbRow>(listSql, listValues)
        reply.header('x-total-count', String(total))
        return listResult.rows.map((row) => toApiRow(row, fieldMap))
      }
    )

    fastify.get(
      `/${resource}/:id`,
      { schema: { params: idParamSchema } },
      async (request) => {
        const { id } = request.params
        const result = await fastify.pg.query<DbRow>(
          `SELECT * FROM ${quotedTable} WHERE ${quoteColumn(idColumn)}::text = $1`,
          [id]
        )
        if (result.rows.length === 0) httpError(404, `${resource} not found`)
        return toApiRow(result.rows[0], fieldMap)
      }
    )

    if (!readOnly) {
    fastify.post(
      `/${resource}`,
      { schema: { body: crudBodySchema } },
      async (request, reply) => {
        const payload = request.body ?? {}
        const dbPayload = toDbPayload(payload, fieldMap)

        if (config.createFieldDefaults) {
          for (const [dbColumn, resolver] of Object.entries(config.createFieldDefaults)) {
            if (dbPayload[dbColumn] === undefined || dbPayload[dbColumn] === null || dbPayload[dbColumn] === '') {
              dbPayload[dbColumn] = await resolver(fastify)
            }
          }
        }

        const columns = Object.keys(dbPayload)
        const values = Object.values(dbPayload)

        let sql = `INSERT INTO ${quotedTable}`
        if (columns.length === 0) {
          sql += ' DEFAULT VALUES RETURNING *'
        } else {
          const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
          const columnList = columns.map(quoteColumn).join(', ')
          sql += ` (${columnList}) VALUES (${placeholders}) RETURNING *`
        }

        const result = await fastify.pg.query<DbRow>(sql, values)
        return reply.code(201).send(toApiRow(result.rows[0], fieldMap))
      }
    )

    fastify.patch(
      `/${resource}/:id`,
      { schema: { params: idParamSchema, body: crudBodySchema } },
      async (request) => {
        const { id } = request.params
        const payload = request.body
        const dbPayload = toDbPayload(payload, fieldMap)

        const columns = Object.keys(dbPayload)
        if (columns.length === 0) {
          const unchanged = await fastify.pg.query<DbRow>(
            `SELECT * FROM ${quotedTable} WHERE ${quoteColumn(idColumn)}::text = $1`,
            [id]
          )
          if (unchanged.rows.length === 0) httpError(404, `${resource} not found`)
          return toApiRow(unchanged.rows[0], fieldMap)
        }

        const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
        const values = [...Object.values(dbPayload), id]
        const result = await fastify.pg.query<DbRow>(
          `UPDATE ${quotedTable} SET ${assignments} WHERE ${quoteColumn(idColumn)}::text = $${values.length} RETURNING *`,
          values
        )

        if (result.rows.length === 0) httpError(404, `${resource} not found`)
        return toApiRow(result.rows[0], fieldMap)
      }
    )

    fastify.delete(
      `/${resource}/:id`,
      { schema: { params: idParamSchema } },
      async (request) => {
        const { id } = request.params
        const result = await fastify.pg.query<DbRow>(
          `DELETE FROM ${quotedTable} WHERE ${quoteColumn(idColumn)}::text = $1 RETURNING *`,
          [id]
        )
        if (result.rows.length === 0) httpError(404, `${resource} not found`)
        return toApiRow(result.rows[0], fieldMap)
      }
    )
    }
  }
}

export default adminCrudRoutes
