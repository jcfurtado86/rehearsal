import type { FastifyInstance, FastifyPluginAsync } from 'fastify'

type DbRow = Record<string, unknown>
type FieldMap = Record<string, string>
type ChatRole = 'user' | 'assistant' | 'system'

type CrudResourceConfig = {
  resource: string
  table: string
  idColumn?: string
  fieldMap: FieldMap
  sortableColumns: string[]
  defaultSortColumn: string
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

const rowToMensagemApi = (row: DbRow) => ({
  id: String(row.id),
  salaId: String(row.sala_id),
  role: toApiRole(row.papel),
  content: String(row.conteudo ?? ''),
  createdAt: row.criado_em,
  userId: row.usuario_id ?? null,
  avatarId: row.avatar_id ?? null
})

type MensagemBody = {
  role?: ChatRole
  content?: string
  userId?: string
  avatarId?: string
  salaId?: string
}

async function resolveMensagemActors(
  fastify: FastifyInstance,
  salaId: string,
  role: ChatRole,
  payload: MensagemBody
): Promise<{ userId: string | null; avatarId: string | null }> {
  const salaResult = await fastify.pg.query<{ dono_id: string }>(
    'SELECT dono_id FROM salas WHERE id::text = $1',
    [salaId]
  )
  if (salaResult.rowCount === 0) fail(404, 'sala not found')

  const salaOwnerId = salaResult.rows[0]?.dono_id
  let userId: string | null = null
  let avatarId: string | null = null

  if (role === 'user') {
    userId = payload.userId ?? salaOwnerId ?? null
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
  payload: MensagemBody
): Promise<DbRow> {
  const role = payload.role ?? 'user'
  const content = payload.content?.trim()
  if (!content) fail(400, 'content is required')

  const actors = await resolveMensagemActors(fastify, salaId, role, payload)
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
        ativo: 'ativo'
      },
      sortableColumns: ['id', 'nome', 'duracao_minutos', 'ativo', 'criado_em', 'atualizado_em'],
      defaultSortColumn: 'criado_em'
    },
    {
      resource: 'configuracao',
      table: 'salas_configuracoes',
      idColumn: 'sala_id',
      fieldMap: {
        salaId: 'sala_id',
        avatarId: 'avatar_id',
        promptSistema: 'prompt_sistema',
        modo: 'modo',
        configExtra: 'config_extra',
        microfonePermitido: 'microfone_permitido',
        pontuacaoHabilitada: 'pontuacao_habilitada'
      },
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
      fieldMap: {
        atividadeId: 'atividade_id',
        participanteId: 'participante_id',
        resposta: 'resposta',
        pontuacao: 'pontuacao',
        submetidoEm: 'submetido_em'
      },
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
    const payload = (request.body ?? {}) as MensagemBody
    const salaId = typeof payload.salaId === 'string' ? payload.salaId.trim() : ''
    if (!salaId) return reply.code(400).send({ message: 'salaId is required' })
    try {
      const row = await insertMensagemRow(fastify, salaId, payload)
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
    const body = (request.body ?? {}) as MensagemBody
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

    const resolverPayload: MensagemBody = {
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

  // Semantic style for sala configuration.
  fastify.get('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      'SELECT * FROM salas_configuracoes WHERE sala_id::text = $1',
      [salaId]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], {
      salaId: 'sala_id',
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    })
  })

  // Upsert semantics on create endpoint.
  fastify.post('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    const mapped = toDbPayload(payload, {
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    })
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

    return reply.code(201).send(toApiRow(result.rows[0], {
      salaId: 'sala_id',
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    }))
  })

  fastify.patch('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const payload = (request.body ?? {}) as Record<string, unknown>
    const mapped = toDbPayload(payload, {
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    })
    const columns = Object.keys(mapped)
    if (columns.length === 0) {
      const unchanged = await fastify.pg.query<DbRow>(
        'SELECT * FROM salas_configuracoes WHERE sala_id::text = $1',
        [salaId]
      )
      if (unchanged.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })
      return toApiRow(unchanged.rows[0], {
        salaId: 'sala_id',
        avatarId: 'avatar_id',
        promptSistema: 'prompt_sistema',
        modo: 'modo',
        configExtra: 'config_extra',
        microfonePermitido: 'microfone_permitido',
        pontuacaoHabilitada: 'pontuacao_habilitada'
      })
    }

    const assignments = columns.map((column, idx) => `${quoteColumn(column)} = $${idx + 1}`).join(', ')
    const values = [...Object.values(mapped), salaId]
    const result = await fastify.pg.query<DbRow>(
      `UPDATE salas_configuracoes SET ${assignments} WHERE sala_id::text = $${values.length} RETURNING *`,
      values
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], {
      salaId: 'sala_id',
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    })
  })

  fastify.delete('/salas/:salaId/configuracao', async (request, reply) => {
    const { salaId } = request.params as { salaId: string }
    const result = await fastify.pg.query<DbRow>(
      'DELETE FROM salas_configuracoes WHERE sala_id::text = $1 RETURNING *',
      [salaId]
    )
    if (result.rowCount === 0) return reply.code(404).send({ message: 'configuracao not found' })

    return toApiRow(result.rows[0], {
      salaId: 'sala_id',
      avatarId: 'avatar_id',
      promptSistema: 'prompt_sistema',
      modo: 'modo',
      configExtra: 'config_extra',
      microfonePermitido: 'microfone_permitido',
      pontuacaoHabilitada: 'pontuacao_habilitada'
    })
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
    const payload = (request.body ?? {}) as MensagemBody

    try {
      const row = await insertMensagemRow(fastify, salaId, payload)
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
