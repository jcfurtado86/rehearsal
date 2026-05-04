import type { ChatRole, Mensagem, MensagemInput } from '@talkora/shared'
import type { FastifyInstance, FastifyPluginAsync } from 'fastify'

type DbRow = Record<string, unknown>
type FieldMap = Record<string, string>

type CrudResourceConfig = {
  resource: string
  table: string
  idColumn?: string
  fieldMap: FieldMap
  sortableColumns: string[]
  defaultSortColumn: string
}

type RespostaAtividadePayload =
  | { tipo: 'texto'; valor: string }
  | { tipo: 'opcao_unica'; opcaoId: string }

type AvaliacaoConfig =
  | { modo: 'sem_gabarito' }
  | {
      modo: 'com_gabarito'
      gabarito?: unknown
      feedbackCorreto?: string
      feedbackIncorreto?: string
    }

/** API ↔ DB mapping for `salas_configuracoes` (read + list responses). */
const salaConfiguracaoApiFieldMap: FieldMap = {
  salaId: 'sala_id',
  avatarId: 'avatar_id',
  promptSistema: 'prompt_sistema',
  imagemFundo: 'imagem_fundo',
  modo: 'modo',
  configExtra: 'config_extra',
  microfonePermitido: 'microfone_permitido',
  pontuacaoHabilitada: 'pontuacao_habilitada'
}

/** Payload keys accepted on POST/PATCH `/salas/:id/configuracao`. */
const salaConfiguracaoWriteFieldMap: FieldMap = {
  avatarId: 'avatar_id',
  promptSistema: 'prompt_sistema',
  imagemFundo: 'imagem_fundo',
  modo: 'modo',
  configExtra: 'config_extra',
  microfonePermitido: 'microfone_permitido',
  pontuacaoHabilitada: 'pontuacao_habilitada'
}

const toInt = (value: unknown): number | undefined => {
  if (typeof value !== 'string') return undefined
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? undefined : parsed
}

const normalizeIds = (query: Record<string, unknown>): string[] => {
  const idParam = query.id
  if (Array.isArray(idParam)) {
    return idParam.filter((id): id is string => typeof id === 'string')
  }
  if (typeof idParam === 'string') {
    return [idParam]
  }
  return []
}

const quoteColumn = (column: string): string => `"${column.replaceAll('"', '""')}"`

const toApiRow = (row: DbRow, fieldMap: FieldMap): DbRow => {
  const reverseMap = Object.entries(fieldMap).reduce<Record<string, string>>((acc, [apiField, dbField]) => {
    acc[dbField] = apiField
    return acc
  }, {})

  const mapped: DbRow = {}
  for (const [dbKey, value] of Object.entries(row)) {
    mapped[reverseMap[dbKey] ?? dbKey] = value
  }

  if (mapped.criado_em !== undefined) {
    mapped.criadoEm = mapped.criado_em
    delete mapped.criado_em
  }
  if (mapped.atualizado_em !== undefined) {
    mapped.atualizadoEm = mapped.atualizado_em
    delete mapped.atualizado_em
  }

  return mapped
}

const toDbPayload = (payload: Record<string, unknown> | undefined, fieldMap: FieldMap): Record<string, unknown> => {
  if (payload == null) return {}

  const mapped: Record<string, unknown> = {}
  for (const [apiField, dbField] of Object.entries(fieldMap)) {
    if (Object.prototype.hasOwnProperty.call(payload, apiField)) {
      mapped[dbField] = payload[apiField]
    }
  }

  return mapped
}

const toDbPapel = (role: ChatRole): 'usuario' | 'assistente' | 'sistema' => {
  if (role === 'user') return 'usuario'
  if (role === 'assistant') return 'assistente'
  return 'sistema'
}

const toApiRole = (papel: unknown): ChatRole => {
  if (papel === 'usuario') return 'user'
  if (papel === 'assistente') return 'assistant'
  return 'system'
}

function fail(statusCode: number, message: string): never {
  const e = new Error(message) as Error & { statusCode: number }
  e.statusCode = statusCode
  throw e
}

const rowToMensagemApi = (row: DbRow): Mensagem => ({
  id: String(row.id),
  salaId: String(row.sala_id),
  role: toApiRole(row.papel),
  content: String(row.conteudo ?? ''),
  createdAt: String(row.criado_em),
  userId: (row.usuario_id ?? null) as string | null,
  avatarId: (row.avatar_id ?? null) as string | null
})

const submissaoFieldMap: FieldMap = {
  atividadeId: 'atividade_id',
  participanteId: 'participante_id',
  resposta: 'resposta',
  pontuacao: 'pontuacao',
  feedback: 'feedback',
  submetidoEm: 'submetido_em'
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  return {}
}

function getAvaliacao(configAtividade: unknown): AvaliacaoConfig {
  const cfg = asObject(configAtividade)
  const avaliacao = asObject(cfg.avaliacao)
  if (avaliacao.modo === 'com_gabarito') {
    return {
      modo: 'com_gabarito',
      gabarito: avaliacao.gabarito,
      feedbackCorreto: typeof avaliacao.feedbackCorreto === 'string' ? avaliacao.feedbackCorreto : undefined,
      feedbackIncorreto: typeof avaliacao.feedbackIncorreto === 'string' ? avaliacao.feedbackIncorreto : undefined
    }
  }
  return { modo: 'sem_gabarito' }
}

function validateResposta(tipoAtividade: unknown, configAtividade: unknown, resposta: unknown): RespostaAtividadePayload {
  const value = asObject(resposta)
  if (tipoAtividade === 'texto_com_pergunta') {
    if (value.tipo !== 'texto' || typeof value.valor !== 'string' || value.valor.trim().length === 0) {
      fail(400, 'resposta texto is required for texto_com_pergunta')
    }
    return { tipo: 'texto', valor: value.valor.trim() }
  }

  if (tipoAtividade === 'multipla_escolha') {
    if (value.tipo !== 'opcao_unica' || typeof value.opcaoId !== 'string' || value.opcaoId.trim().length === 0) {
      fail(400, 'opcaoId is required for multipla_escolha')
    }
    const cfg = asObject(configAtividade)
    const opcoes = Array.isArray(cfg.opcoes) ? cfg.opcoes.map(asObject) : []
    const opcaoId = value.opcaoId.trim()
    if (!opcoes.some((opcao) => opcao.id === opcaoId)) fail(400, 'opcaoId is not configured for atividade')
    return { tipo: 'opcao_unica', opcaoId }
  }

  fail(400, 'atividade tipo is not supported')
}

function evaluateResposta(
  avaliacao: AvaliacaoConfig,
  resposta: RespostaAtividadePayload
): { pontuacao: number | null; feedback: Record<string, unknown> | null } {
  if (avaliacao.modo !== 'com_gabarito') return { pontuacao: null, feedback: null }

  let correta = false
  if (resposta.tipo === 'opcao_unica') {
    if (typeof avaliacao.gabarito === 'string') correta = resposta.opcaoId === avaliacao.gabarito
    else {
      const gabarito = asObject(avaliacao.gabarito)
      correta = resposta.opcaoId === gabarito.opcaoId
    }
  } else {
    const gabarito = asObject(avaliacao.gabarito)
    correta = typeof gabarito.valor === 'string' && resposta.valor.trim().toLowerCase() === gabarito.valor.trim().toLowerCase()
  }

  const mensagem = correta ? avaliacao.feedbackCorreto : avaliacao.feedbackIncorreto
  return {
    pontuacao: correta ? 1 : 0,
    feedback: mensagem ? { correta, mensagem } : { correta }
  }
}

async function getSalaLifecycle(
  fastify: FastifyInstance,
  salaId: string
): Promise<{ id: string; donoId: string; ativo: boolean; duracaoMinutos: number | null }> {
  const salaResult = await fastify.pg.query<{ id: string; dono_id: string; ativo: boolean; duracao_minutos: number | null }>(
    'SELECT id::text, dono_id, ativo, duracao_minutos FROM salas WHERE id::text = $1',
    [salaId]
  )
  if (salaResult.rowCount === 0) fail(404, 'sala not found')
  const sala = salaResult.rows[0]
  if (!sala.ativo) fail(403, 'sala is not active')
  return { id: sala.id, donoId: sala.dono_id, ativo: sala.ativo, duracaoMinutos: sala.duracao_minutos }
}

async function ensureSalaParticipante(
  fastify: FastifyInstance,
  salaId: string,
  usuarioId: string
): Promise<DbRow> {
  const result = await fastify.pg.query<DbRow>(
    `INSERT INTO salas_participantes (sala_id, usuario_id)
     VALUES ($1::uuid, $2)
     ON CONFLICT (sala_id, usuario_id) DO UPDATE SET usuario_id = EXCLUDED.usuario_id
     RETURNING id, sala_id, usuario_id, pontuacao_final, entrou_em, concluido_em, atualizado_em`,
    [salaId, usuarioId]
  )
  return result.rows[0]
}

function deadlineFromParticipante(participante: DbRow, duracaoMinutos: number | null): number | null {
  if (duracaoMinutos == null) return null
  const entrouEmMs = new Date(String(participante.entrou_em)).getTime()
  if (Number.isNaN(entrouEmMs)) return null
  return entrouEmMs + duracaoMinutos * 60 * 1000
}

async function assertSalaOpenForParticipante(
  fastify: FastifyInstance,
  participante: DbRow,
  duracaoMinutos: number | null
) {
  if (participante.concluido_em) fail(403, 'sala interaction is finished')
  const deadlineMs = deadlineFromParticipante(participante, duracaoMinutos)
  if (deadlineMs != null && Date.now() >= deadlineMs) {
    await fastify.pg.query(
      `UPDATE salas_participantes
       SET concluido_em = COALESCE(concluido_em, NOW())
       WHERE id::text = $1`,
      [String(participante.id)]
    )
    fail(403, 'sala interaction time has expired')
  }
}

async function resolveMensagemActors(
  fastify: FastifyInstance,
  salaId: string,
  role: ChatRole,
  payload: MensagemInput
): Promise<{ userId: string | null; avatarId: string | null }> {
  const salaResult = await fastify.pg.query<{ dono_id: string }>(
    'SELECT dono_id FROM salas WHERE id::text = $1',
    [salaId]
  )
  if (salaResult.rowCount === 0) fail(404, 'sala not found')

  let userId: string | null = null
  let avatarId: string | null = null

  if (role === 'user') {
    userId = payload.userId ?? null
    if (!userId) fail(400, 'userId is required for user messages')
  }

  if (role === 'assistant') {
    if (payload.avatarId) {
      avatarId = payload.avatarId
    } else {
      const cfg = await fastify.pg.query<{ avatar_id: string }>(
        'SELECT avatar_id FROM salas_configuracoes WHERE sala_id::text = $1',
        [salaId]
      )
      avatarId = cfg.rows[0]?.avatar_id ?? null
    }
    if (!avatarId) fail(400, 'avatarId is required for assistant messages')
  }

  return { userId, avatarId }
}

async function insertMensagemRow(
  fastify: FastifyInstance,
  salaId: string,
  actorUserId: string,
  payload: MensagemInput
): Promise<DbRow> {
  const role = payload.role ?? 'user'
  const content = payload.content?.trim()
  if (!content) fail(400, 'content is required')

  const sala = await getSalaLifecycle(fastify, salaId)
  const participante = await ensureSalaParticipante(fastify, salaId, actorUserId)
  await assertSalaOpenForParticipante(fastify, participante, sala.duracaoMinutos)

  const payloadForActors: MensagemInput = role === 'user'
    ? { ...payload, userId: actorUserId }
    : payload
  const actors = await resolveMensagemActors(fastify, salaId, role, payloadForActors)
  const inserted = await fastify.pg.query<DbRow>(
    `INSERT INTO mensagens_chat (sala_id, usuario_id, avatar_id, papel, conteudo)
     VALUES ($1::uuid, $2, $3::uuid, $4, $5)
     RETURNING id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em`,
    [salaId, actors.userId, actors.avatarId, toDbPapel(role), content]
  )
  return inserted.rows[0]
}

const apiRoutes: FastifyPluginAsync = async (fastify) => {
  const resources: CrudResourceConfig[] = [
    {
      resource: 'salas',
      table: 'salas',
      fieldMap: {
        donoId: 'dono_id',
        nome: 'nome',
        duracaoMinutos: 'duracao_minutos',
        pausada: 'pausada',
        ativo: 'ativo'
      },
      sortableColumns: ['id', 'nome', 'duracao_minutos', 'pausada', 'ativo', 'criado_em', 'atualizado_em'],
      defaultSortColumn: 'criado_em'
    },
    {
      resource: 'configuracao',
      table: 'salas_configuracoes',
      idColumn: 'sala_id',
      fieldMap: salaConfiguracaoApiFieldMap,
      sortableColumns: ['sala_id', 'avatar_id', 'modo', 'criado_em', 'atualizado_em'],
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

  for (const config of resources) {
    const { resource, table, idColumn = 'id', fieldMap, sortableColumns, defaultSortColumn } = config

    fastify.get(`/${resource}`, async (request, reply) => {
      const query = (request.query ?? {}) as Record<string, unknown>
      const ids = normalizeIds(query)
      if (ids.length > 0) {
        const manyResult = await fastify.pg.query<DbRow>(
          `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = ANY($1::text[])`,
          [ids]
        )
        return manyResult.rows.map((row) => toApiRow(row, fieldMap))
      }

      const page = toInt(query.page) ?? toInt(query.current)
      const perPage = toInt(query.perPage) ?? toInt(query.pageSize)
      const start = toInt(query._start)
      const end = toInt(query._end)

      const hasRange = start !== undefined && end !== undefined && end > start
      const limit = hasRange ? end - start : perPage
      const offset = hasRange ? start : (page !== undefined && perPage !== undefined ? (page - 1) * perPage : 0)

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
      reply.header('x-total-count', total)
      return listResult.rows.map((row) => toApiRow(row, fieldMap))
    })

    fastify.get(`/${resource}/:id`, async (request, reply) => {
      const { id } = request.params as { id: string }
      const result = await fastify.pg.query<DbRow>(
        `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1`,
        [id]
      )
      if (result.rowCount === 0) return reply.code(404).send({ message: `${resource} not found` })
      return toApiRow(result.rows[0], fieldMap)
    })

    fastify.post(`/${resource}`, async (request, reply) => {
      const payload = (request.body ?? {}) as Record<string, unknown>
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
    })

    fastify.patch(`/${resource}/:id`, async (request, reply) => {
      const { id } = request.params as { id: string }
      const payload = (request.body ?? {}) as Record<string, unknown>
      const dbPayload = toDbPayload(payload, fieldMap)

      const columns = Object.keys(dbPayload)
      if (columns.length === 0) {
        const unchanged = await fastify.pg.query<DbRow>(
          `SELECT * FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1`,
          [id]
        )
        if (unchanged.rowCount === 0) return reply.code(404).send({ message: `${resource} not found` })
        return toApiRow(unchanged.rows[0], fieldMap)
      }

      const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
      const values = [...Object.values(dbPayload), id]
      const result = await fastify.pg.query<DbRow>(
        `UPDATE ${table} SET ${assignments} WHERE ${quoteColumn(idColumn)}::text = $${values.length} RETURNING *`,
        values
      )

      if (result.rowCount === 0) return reply.code(404).send({ message: `${resource} not found` })
      return toApiRow(result.rows[0], fieldMap)
    })

    fastify.delete(`/${resource}/:id`, async (request, reply) => {
      const { id } = request.params as { id: string }
      const result = await fastify.pg.query<DbRow>(
        `DELETE FROM ${table} WHERE ${quoteColumn(idColumn)}::text = $1 RETURNING *`,
        [id]
      )
      if (result.rowCount === 0) return reply.code(404).send({ message: `${resource} not found` })
      return toApiRow(result.rows[0], fieldMap)
    })
  }

  const mensagemSortColumns = ['id', 'sala_id', 'criado_em']

  fastify.get('/mensagens', async (request, reply) => {
    const query = (request.query ?? {}) as Record<string, unknown>
    const ids = normalizeIds(query)
    if (ids.length > 0) {
      const manyResult = await fastify.pg.query<DbRow>(
        `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em FROM mensagens_chat WHERE id::text = ANY($1::text[])`,
        [ids]
      )
      return manyResult.rows.map(rowToMensagemApi)
    }

    const page = toInt(query.page) ?? toInt(query.current)
    const perPage = toInt(query.perPage) ?? toInt(query.pageSize)
    const start = toInt(query._start)
    const end = toInt(query._end)

    const hasRange = start !== undefined && end !== undefined && end > start
    const limit = hasRange ? end - start : perPage
    const offset = hasRange ? start : page !== undefined && perPage !== undefined ? (page - 1) * perPage : 0

    const sort = typeof query._sort === 'string' ? query._sort : undefined
    const order = typeof query._order === 'string' ? query._order : undefined
    const sortColumn = mensagemSortColumns.includes(sort ?? '') ? (sort as string) : 'criado_em'
    const sortDirection = order?.toLowerCase() === 'asc' ? 'ASC' : 'DESC'

    const countResult = await fastify.pg.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM mensagens_chat')
    const total = Number.parseInt(countResult.rows[0]?.count ?? '0', 10)

    const queryParams: unknown[] = []
    let listSql = `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em FROM mensagens_chat ORDER BY ${quoteColumn(sortColumn)} ${sortDirection}`
    if (limit !== undefined && limit > 0) {
      queryParams.push(limit)
      listSql += ` LIMIT $${queryParams.length}`
    }
    if (offset > 0) {
      queryParams.push(offset)
      listSql += ` OFFSET $${queryParams.length}`
    }

    const listResult = await fastify.pg.query<DbRow>(listSql, queryParams)
    reply.header('x-total-count', total)
    return listResult.rows.map(rowToMensagemApi)
  })

  fastify.get('/mensagens/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const result = await fastify.pg.query<DbRow>(
      `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em FROM mensagens_chat WHERE id::text = $1`,
      [id]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'mensagens not found' })
    return rowToMensagemApi(result.rows[0])
  })

  fastify.post('/mensagens', async (request, reply) => {
    const payload = (request.body ?? {}) as MensagemInput
    const salaId = typeof payload.salaId === 'string' ? payload.salaId.trim() : ''
    if (!salaId) return reply.code(400).send({ message: 'salaId is required' })
    try {
      const row = await insertMensagemRow(fastify, salaId, request.actor.userId, payload)
      return reply.code(201).send(rowToMensagemApi(row))
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  fastify.patch('/mensagens/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const body = (request.body ?? {}) as MensagemInput
    const prev = await fastify.pg.query<DbRow>(
      `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo FROM mensagens_chat WHERE id::text = $1`,
      [id]
    )
    if (prev.rowCount === 0) return reply.code(404).send({ message: 'mensagens not found' })
    const row0 = prev.rows[0]

    const salaNext = typeof body.salaId === 'string' ? body.salaId.trim() : String(row0.sala_id)
    const roleNext: ChatRole = body.role ?? toApiRole(row0.papel)
    let contentNext: string
    if (typeof body.content === 'string') contentNext = body.content.trim()
    else contentNext = String(row0.conteudo ?? '').trim()
    if (!contentNext) return reply.code(400).send({ message: 'content is required' })

    const resolverPayload: MensagemInput = {
      salaId: salaNext,
      role: roleNext,
      content: contentNext
    }
    if (typeof body.userId === 'string') resolverPayload.userId = body.userId
    else if (roleNext === 'user' && row0.usuario_id) resolverPayload.userId = String(row0.usuario_id)

    if (typeof body.avatarId === 'string') resolverPayload.avatarId = body.avatarId
    else if (roleNext === 'assistant' && row0.avatar_id) resolverPayload.avatarId = String(row0.avatar_id)

    try {
      const actors = await resolveMensagemActors(fastify, salaNext, roleNext, resolverPayload)
      const updated = await fastify.pg.query<DbRow>(
        `UPDATE mensagens_chat SET sala_id = $1::uuid, usuario_id = $2, avatar_id = $3::uuid, papel = $4, conteudo = $5
         WHERE id::text = $6
         RETURNING id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em`,
        [salaNext, actors.userId, actors.avatarId, toDbPapel(roleNext), contentNext, id]
      )
      if (updated.rowCount === 0) return reply.code(404).send({ message: 'mensagens not found' })
      return rowToMensagemApi(updated.rows[0])
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  fastify.delete('/mensagens/:id', async (request, reply) => {
    const { id } = request.params as { id: string }
    const result = await fastify.pg.query<DbRow>(
      'DELETE FROM mensagens_chat WHERE id::text = $1 RETURNING id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em',
      [id]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'mensagens not found' })
    return rowToMensagemApi(result.rows[0])
  })

  // Convenience domain route: create/list atividades scoped by sala.
  // This keeps the standard /atividades CRUD while supporting /salas/:salaId/atividades flow.
  fastify.post('/salas/:salaId/atividades', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    const mapped = toDbPayload(payload, {
      titulo: 'titulo',
      tipo: 'tipo',
      ordem: 'ordem',
      configAtividade: 'config_atividade'
    })
    mapped.sala_id = salaId

    const columns = Object.keys(mapped)
    const values = Object.values(mapped)
    const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
    const columnList = columns.map(quoteColumn).join(', ')

    const result = await fastify.pg.query<DbRow>(
      `INSERT INTO atividades (${columnList}) VALUES (${placeholders}) RETURNING *`,
      values
    )
    return reply.code(201).send(toApiRow(result.rows[0], {
      salaId: 'sala_id',
      titulo: 'titulo',
      tipo: 'tipo',
      ordem: 'ordem',
      configAtividade: 'config_atividade'
    }))
  })

  fastify.get('/salas/:salaId/atividades', async (request) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      'SELECT * FROM atividades WHERE sala_id::text = $1 ORDER BY ordem ASC, criado_em ASC',
      [salaId]
    )

    return result.rows.map((row) =>
      toApiRow(row, {
        salaId: 'sala_id',
        titulo: 'titulo',
        tipo: 'tipo',
        ordem: 'ordem',
        configAtividade: 'config_atividade'
      })
    )
  })

  fastify.post('/salas/:salaId/participantes', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    try {
      const sala = await getSalaLifecycle(fastify, salaId)
      const participante = await ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const deadlineMs = deadlineFromParticipante(participante, sala.duracaoMinutos)
      if (deadlineMs != null && Date.now() >= deadlineMs && !participante.concluido_em) {
        await fastify.pg.query(
          `UPDATE salas_participantes
           SET concluido_em = COALESCE(concluido_em, NOW())
           WHERE id::text = $1`,
          [String(participante.id)]
        )
        participante.concluido_em = new Date().toISOString()
      }

      return reply.code(201).send({
        ...toApiRow(participante, {
          salaId: 'sala_id',
          usuarioId: 'usuario_id',
          pontuacaoFinal: 'pontuacao_final',
          entrouEm: 'entrou_em',
          concluidoEm: 'concluido_em'
        }),
        deadlineEm: deadlineMs == null ? null : new Date(deadlineMs).toISOString()
      })
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  fastify.post('/salas/:salaId/participantes/concluir', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    try {
      await getSalaLifecycle(fastify, salaId)
      const participante = await ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const result = await fastify.pg.query<DbRow>(
        `UPDATE salas_participantes
         SET concluido_em = COALESCE(concluido_em, NOW())
         WHERE id::text = $1
         RETURNING id, sala_id, usuario_id, pontuacao_final, entrou_em, concluido_em, atualizado_em`,
        [String(participante.id)]
      )
      return reply.send(toApiRow(result.rows[0], {
        salaId: 'sala_id',
        usuarioId: 'usuario_id',
        pontuacaoFinal: 'pontuacao_final',
        entrouEm: 'entrou_em',
        concluidoEm: 'concluido_em'
      }))
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  fastify.get('/salas/:salaId/submissoes', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    try {
      await getSalaLifecycle(fastify, salaId)
      const participante = await ensureSalaParticipante(fastify, salaId, request.actor.userId)
      const result = await fastify.pg.query<DbRow>(
        `SELECT s.*
         FROM atividades_submissoes s
         JOIN atividades a ON a.id = s.atividade_id
         WHERE a.sala_id::text = $1 AND s.participante_id::text = $2
         ORDER BY a.ordem ASC, s.submetido_em ASC`,
        [salaId, String(participante.id)]
      )
      return result.rows.map((row) => toApiRow(row, submissaoFieldMap))
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  fastify.post('/salas/:salaId/submissoes', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    try {
      const sala = await getSalaLifecycle(fastify, salaId)
      const participante = await ensureSalaParticipante(fastify, salaId, request.actor.userId)
      await assertSalaOpenForParticipante(fastify, participante, sala.duracaoMinutos)

      const atividadeId = typeof payload.atividadeId === 'string' ? payload.atividadeId.trim() : ''
      if (!atividadeId) fail(400, 'atividadeId is required')
      const atividadeResult = await fastify.pg.query<DbRow>(
        `SELECT id, sala_id, tipo, config_atividade
         FROM atividades
         WHERE id::text = $1 AND sala_id::text = $2`,
        [atividadeId, salaId]
      )
      if (atividadeResult.rowCount === 0) fail(404, 'atividade not found in sala')

      const atividade = atividadeResult.rows[0]
      const resposta = validateResposta(atividade.tipo, atividade.config_atividade, payload.resposta)
      const avaliacao = getAvaliacao(atividade.config_atividade)
      const { pontuacao, feedback } = evaluateResposta(avaliacao, resposta)

      const result = await fastify.pg.query<DbRow>(
        `INSERT INTO atividades_submissoes (atividade_id, participante_id, resposta, pontuacao, feedback, submetido_em)
         VALUES ($1::uuid, $2::uuid, $3::jsonb, $4, $5::jsonb, NOW())
         ON CONFLICT (atividade_id, participante_id) DO UPDATE
         SET resposta = EXCLUDED.resposta,
             pontuacao = EXCLUDED.pontuacao,
             feedback = EXCLUDED.feedback,
             submetido_em = EXCLUDED.submetido_em
         RETURNING *`,
        [atividadeId, String(participante.id), JSON.stringify(resposta), pontuacao, feedback == null ? null : JSON.stringify(feedback)]
      )

      return reply.code(201).send(toApiRow(result.rows[0], submissaoFieldMap))
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })

  // Semantic style for sala configuration.
  fastify.get('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      'SELECT * FROM salas_configuracoes WHERE sala_id::text = $1',
      [salaId]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], salaConfiguracaoApiFieldMap)
  })

  // Upsert semantics on create endpoint.
  fastify.post('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    const mapped = toDbPayload(payload, salaConfiguracaoWriteFieldMap)
    mapped.sala_id = salaId

    const columns = Object.keys(mapped)
    const values = Object.values(mapped)
    const placeholders = columns.map((_, idx) => `$${idx + 1}`).join(', ')
    const nonKeyUpdates = columns
      .filter((column) => column !== 'sala_id')
      .map((column) => `${quoteColumn(column)} = EXCLUDED.${quoteColumn(column)}`)
    const updates = nonKeyUpdates.length > 0
      ? nonKeyUpdates.join(', ')
      : 'sala_id = EXCLUDED.sala_id'
    const columnList = columns.map(quoteColumn).join(', ')

    const result = await fastify.pg.query<DbRow>(
      `INSERT INTO salas_configuracoes (${columnList}) VALUES (${placeholders})
       ON CONFLICT (sala_id) DO UPDATE SET ${updates}
       RETURNING *`,
      values
    )

    return reply.code(201).send(toApiRow(result.rows[0], salaConfiguracaoApiFieldMap))
  })

  fastify.patch('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    const mapped = toDbPayload(payload, salaConfiguracaoWriteFieldMap)
    const columns = Object.keys(mapped)
    if (columns.length === 0) {
      const unchanged = await fastify.pg.query<DbRow>(
        'SELECT * FROM salas_configuracoes WHERE sala_id::text = $1',
        [salaId]
      )
      if (unchanged.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })
      return toApiRow(unchanged.rows[0], salaConfiguracaoApiFieldMap)
    }

    const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
    const values = [...Object.values(mapped), salaId]
    const result = await fastify.pg.query<DbRow>(
      `UPDATE salas_configuracoes SET ${assignments} WHERE sala_id::text = $${values.length} RETURNING *`,
      values
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], salaConfiguracaoApiFieldMap)
  })

  fastify.delete('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      'DELETE FROM salas_configuracoes WHERE sala_id::text = $1 RETURNING *',
      [salaId]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], salaConfiguracaoApiFieldMap)
  })

  fastify.get('/salas/:salaId/mensagens', async (request) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      `SELECT id, sala_id, usuario_id, avatar_id, papel, conteudo, criado_em
       FROM mensagens_chat
       WHERE sala_id::text = $1
       ORDER BY criado_em ASC, id ASC`,
      [salaId]
    )

    return result.rows.map(rowToMensagemApi)
  })

  fastify.post('/salas/:salaId/mensagens', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as MensagemInput

    try {
      const row = await insertMensagemRow(fastify, salaId, request.actor.userId, payload)
      return reply.code(201).send(rowToMensagemApi(row))
    } catch (e) {
      if (e instanceof Error && 'statusCode' in e) {
        const err = e as Error & { statusCode: number }
        return reply.code(err.statusCode).send({ message: err.message })
      }
      throw e
    }
  })
}

export default apiRoutes
