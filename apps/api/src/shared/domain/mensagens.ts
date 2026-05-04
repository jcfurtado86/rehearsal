import type { ChatRole, Mensagem, MensagemInput } from '@talkora/shared'
import type { FastifyInstance } from 'fastify'
import { httpError } from '../http/http-error'
import type { DbRow } from '../db/mapping'

export const toDbPapel = (role: ChatRole): 'usuario' | 'assistente' | 'sistema' => {
  if (role === 'user') return 'usuario'
  if (role === 'assistant') return 'assistente'
  return 'sistema'
}

export const toApiRole = (papel: unknown): ChatRole => {
  if (papel === 'usuario') return 'user'
  if (papel === 'assistente') return 'assistant'
  return 'system'
}

export const rowToMensagemApi = (row: DbRow): Mensagem => ({
  id: String(row.id),
  salaId: String(row.sala_id),
  role: toApiRole(row.papel),
  content: String(row.conteudo ?? ''),
  createdAt: String(row.criado_em),
  userId: (row.usuario_id ?? null) as string | null,
  avatarId: (row.avatar_id ?? null) as string | null
})

export async function resolveMensagemActors(
  fastify: FastifyInstance,
  salaId: string,
  role: ChatRole,
  payload: MensagemInput
): Promise<{ userId: string | null; avatarId: string | null }> {
  const salaResult = await fastify.pg.query<{ dono_id: string }>(
    'SELECT dono_id FROM salas WHERE id::text = $1',
    [salaId]
  )
  if (salaResult.rows.length === 0) httpError(404, 'sala not found')

  let userId: string | null = null
  let avatarId: string | null = null

  if (role === 'user') {
    userId = payload.userId ?? null
    if (!userId) httpError(400, 'userId is required for user messages')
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
    if (!avatarId) httpError(400, 'avatarId is required for assistant messages')
  }

  return { userId, avatarId }
}
