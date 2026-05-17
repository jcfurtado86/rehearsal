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

function toSalaReviewRole(papel: unknown): 'user' | 'assistant' | 'system' {
  if (papel === 'usuario') return 'user'
  if (papel === 'assistente') return 'assistant'
  return 'system'
}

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

  fastify.get(
    '/salas/:id/review',
    { schema: { params: idParamSchema } },
    async (request) => {
      const { id } = request.params

      const salaResult = await fastify.pg.query<DbRow>(
        `SELECT * FROM salas WHERE id::text = $1`,
        [id]
      )
      if (salaResult.rows.length === 0) httpError(404, 'salas not found')

      const configResult = await fastify.pg.query<DbRow>(
        `SELECT * FROM salas_configuracoes WHERE sala_id::text = $1`,
        [id]
      )

      const atividadesResult = await fastify.pg.query<DbRow>(
        `SELECT
           sa.id::text AS sala_atividade_id,
           sa.ordem,
           sa.ativo,
           a.id::text AS atividade_id,
           a.titulo,
           a.tipo,
           a.config_atividade
         FROM salas_atividades sa
         JOIN atividades a ON a.id = sa.atividade_id
         WHERE sa.sala_id::text = $1
         ORDER BY sa.ordem ASC, sa.criado_em ASC`,
        [id]
      )

      const participantesResult = await fastify.pg.query<DbRow>(
        `SELECT
           sp.id::text AS id,
           sp.sala_id::text AS sala_id,
           sp.usuario_id,
           sp.pontuacao_final,
           sp.entrou_em,
           sp.concluido_em,
           sp.atualizado_em,
           u.name AS usuario_nome,
           u.email AS usuario_email
         FROM salas_participantes sp
         LEFT JOIN "user" u ON u.id = sp.usuario_id
         WHERE sp.sala_id::text = $1
         ORDER BY sp.entrou_em ASC`,
        [id]
      )

      const submissoesResult = await fastify.pg.query<DbRow>(
        `SELECT
           s.id::text AS id,
           s.sala_atividade_id::text AS sala_atividade_id,
           sa.atividade_id::text AS atividade_id,
           s.participante_id::text AS participante_id,
           s.resposta,
           s.pontuacao,
           s.feedback,
           s.submetido_em
         FROM atividades_submissoes s
         JOIN salas_atividades sa ON sa.id = s.sala_atividade_id
         WHERE sa.sala_id::text = $1
         ORDER BY sa.ordem ASC, s.submetido_em ASC`,
        [id]
      )

      const mensagensResult = await fastify.pg.query<DbRow>(
        `SELECT
           m.id::text AS id,
           m.sala_id::text AS sala_id,
           m.usuario_id,
           m.avatar_id::text AS avatar_id,
           m.papel,
           m.conteudo,
           m.criado_em,
           u.name AS usuario_nome,
           u.email AS usuario_email
         FROM mensagens_chat m
         LEFT JOIN "user" u ON u.id = m.usuario_id
         WHERE m.sala_id::text = $1
         ORDER BY m.criado_em ASC, m.id ASC`,
        [id]
      )

      const participantes = participantesResult.rows.map((row) => ({
        id: String(row.id),
        salaId: String(row.sala_id),
        usuarioId: String(row.usuario_id),
        usuarioNome: row.usuario_nome == null ? null : String(row.usuario_nome),
        usuarioEmail: row.usuario_email == null ? null : String(row.usuario_email),
        pontuacaoFinal: row.pontuacao_final == null ? null : Number(row.pontuacao_final),
        entrouEm: String(row.entrou_em),
        concluidoEm: row.concluido_em == null ? null : String(row.concluido_em),
        atualizadoEm: row.atualizado_em == null ? null : String(row.atualizado_em)
      }))

      const participantByUserId = new Map(participantes.map((p) => [p.usuarioId, p]))
      const transcriptByParticipanteId = new Map<string, DbRow[]>()
      for (const participante of participantes) transcriptByParticipanteId.set(participante.id, [])

      let activeParticipanteId: string | null = null
      for (const mensagem of mensagensResult.rows) {
        const userId = mensagem.usuario_id == null ? null : String(mensagem.usuario_id)
        const role = toSalaReviewRole(mensagem.papel)
        if (role === 'user' && userId) {
          activeParticipanteId = participantByUserId.get(userId)?.id ?? null
        }
        if (activeParticipanteId) {
          transcriptByParticipanteId.get(activeParticipanteId)?.push(mensagem)
        }
      }

      const submissoesByParticipanteId = new Map<string, DbRow[]>()
      for (const submissao of submissoesResult.rows) {
        const participanteId = String(submissao.participante_id)
        const current = submissoesByParticipanteId.get(participanteId) ?? []
        current.push(submissao)
        submissoesByParticipanteId.set(participanteId, current)
      }

      return {
        sala: toApiRow(salaResult.rows[0], {
          donoId: 'dono_id',
          codigoConvite: 'codigo_convite',
          duracaoMinutos: 'duracao_minutos'
        }),
        config: configResult.rows[0] ? toApiRow(configResult.rows[0], salaConfiguracaoApiFieldMap) : null,
        atividades: atividadesResult.rows.map((row) => ({
          id: String(row.atividade_id),
          salaAtividadeId: String(row.sala_atividade_id),
          titulo: String(row.titulo),
          tipo: String(row.tipo),
          ordem: Number(row.ordem ?? 0),
          ativo: row.ativo === true,
          configAtividade: row.config_atividade
        })),
        participantes: participantes.map((participante) => ({
          ...participante,
          submissoes: (submissoesByParticipanteId.get(participante.id) ?? []).map((row) => ({
            id: String(row.id),
            salaAtividadeId: String(row.sala_atividade_id),
            atividadeId: String(row.atividade_id),
            participanteId: String(row.participante_id),
            resposta: row.resposta,
            pontuacao: row.pontuacao == null ? null : Number(row.pontuacao),
            feedback: row.feedback ?? null,
            submetidoEm: row.submetido_em == null ? null : String(row.submetido_em)
          })),
          mensagens: (transcriptByParticipanteId.get(participante.id) ?? []).map((row) => ({
            id: String(row.id),
            salaId: String(row.sala_id),
            role: toSalaReviewRole(row.papel),
            content: String(row.conteudo ?? ''),
            createdAt: String(row.criado_em),
            userId: row.usuario_id == null ? null : String(row.usuario_id),
            avatarId: row.avatar_id == null ? null : String(row.avatar_id),
            usuarioNome: row.usuario_nome == null ? null : String(row.usuario_nome),
            usuarioEmail: row.usuario_email == null ? null : String(row.usuario_email)
          }))
        })),
        mensagens: mensagensResult.rows.map((row) => ({
          id: String(row.id),
          salaId: String(row.sala_id),
          role: toSalaReviewRole(row.papel),
          content: String(row.conteudo ?? ''),
          createdAt: String(row.criado_em),
          userId: row.usuario_id == null ? null : String(row.usuario_id),
          avatarId: row.avatar_id == null ? null : String(row.avatar_id),
          usuarioNome: row.usuario_nome == null ? null : String(row.usuario_nome),
          usuarioEmail: row.usuario_email == null ? null : String(row.usuario_email)
        }))
      }
    }
  )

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
