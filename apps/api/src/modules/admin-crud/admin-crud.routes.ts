import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { httpError } from '../../shared/http/http-error'
import type { DbRow, FieldMap } from '../../shared/db/mapper'
import { quoteColumn, toApiRow, toDbPayload } from '../../shared/db/mapper'
import { normalizeIdsFromQuery, parseRefineListPagination } from '../../shared/http/pagination'
import { salaConfiguracaoApiFieldMap } from '../../shared/domain/sala-configuracao'
import { submissaoFieldMap } from '../submissoes/submissoes.mappers'
import { idParamSchema, listQuerySchema } from '../http-common.schemas'

type CrudResourceConfig = {
  resource: string
  table: string
  idColumn?: string
  fieldMap: FieldMap
  sortableColumns: string[]
  defaultSortColumn: string
}

const crudBodySchema = z.record(z.string(), z.unknown()).default({})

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
    defaultSortColumn: 'criado_em'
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
      salaId: 'sala_id',
      titulo: 'titulo',
      tipo: 'tipo',
      ordem: 'ordem',
      configAtividade: 'config_atividade'
    },
    sortableColumns: ['id', 'sala_id', 'titulo', 'tipo', 'ordem', 'criado_em', 'atualizado_em'],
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
    sortableColumns: ['id', 'atividade_id', 'participante_id', 'submetido_em', 'pontuacao'],
    defaultSortColumn: 'submetido_em'
  }
]

const adminCrudRoutes: FastifyPluginAsyncZod = async (fastify) => {
  for (const config of resources) {
    const { resource, table, idColumn = 'id', fieldMap, sortableColumns, defaultSortColumn } = config

    fastify.get(
      `/${resource}`,
      { schema: { querystring: listQuerySchema } },
      async (request, reply) => {
        const query = request.query
        const ids = normalizeIdsFromQuery(query)
        if (ids.length > 0) {
          const manyResult = await fastify.pg.query<DbRow>(
            `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = ANY($1::text[])`,
            [ids]
          )
          return manyResult.rows.map((row) => toApiRow(row, fieldMap))
        }

        const { limit, offset } = parseRefineListPagination(query)
        const sort = typeof query._sort === 'string' ? query._sort : undefined
        const order = typeof query._order === 'string' ? query._order : undefined
        const sortColumn = sortableColumns.includes(sort ?? '') ? (sort as string) : defaultSortColumn
        const sortDirection = order?.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

        const countResult = await fastify.pg.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM ${table}`)
        const total = Number.parseInt(countResult.rows[0]?.count ?? '0', 10)

        const queryParams: unknown[] = []
        let listSql = `SELECT * FROM ${table} ORDER BY ${quoteColumn(sortColumn)} ${sortDirection}`
        if (limit !== undefined && limit > 0) {
          queryParams.push(limit)
          listSql += ` LIMIT $${queryParams.length}`
        }
        if (offset > 0) {
          queryParams.push(offset)
          listSql += ` OFFSET $${queryParams.length}`
        }

        const listResult = await fastify.pg.query<DbRow>(listSql, queryParams)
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
          `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1`,
          [id]
        )
        if (result.rows.length === 0) httpError(404, `${resource} not found`)
        return toApiRow(result.rows[0], fieldMap)
      }
    )

    fastify.post(
      `/${resource}`,
      { schema: { body: crudBodySchema } },
      async (request, reply) => {
        const payload = request.body
        const dbPayload = toDbPayload(payload, fieldMap)

        const columns = Object.keys(dbPayload)
        const values = Object.values(dbPayload)

        let sql = `INSERT INTO ${table}`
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
            `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1`,
            [id]
          )
          if (unchanged.rows.length === 0) httpError(404, `${resource} not found`)
          return toApiRow(unchanged.rows[0], fieldMap)
        }

        const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
        const values = [...Object.values(dbPayload), id]
        const result = await fastify.pg.query<DbRow>(
          `UPDATE ${table} SET ${assignments} WHERE ${quoteColumn(idColumn)}::text = $${values.length} RETURNING *`,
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
          `DELETE FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1 RETURNING *`,
          [id]
        )
        if (result.rows.length === 0) httpError(404, `${resource} not found`)
        return toApiRow(result.rows[0], fieldMap)
      }
    )
  }
}

export default adminCrudRoutes
