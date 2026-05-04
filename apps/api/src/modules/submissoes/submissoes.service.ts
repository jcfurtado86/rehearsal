import { httpError } from '../../shared/http/http-error'
import type { RespostaAtividadePayload } from './submissoes.evaluator'

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  return {}
}

export function validateResposta(tipoAtividade: unknown, configAtividade: unknown, resposta: unknown): RespostaAtividadePayload {
  const value = asObject(resposta)
  if (tipoAtividade === 'texto_com_pergunta') {
    if (value.tipo !== 'texto' || typeof value.valor !== 'string' || value.valor.trim().length === 0) {
      httpError(400, 'resposta texto is required for texto_com_pergunta')
    }
    return { tipo: 'texto', valor: value.valor.trim() }
  }

  if (tipoAtividade === 'multipla_escolha') {
    if (value.tipo !== 'opcao_unica' || typeof value.opcaoId !== 'string' || value.opcaoId.trim().length === 0) {
      httpError(400, 'opcaoId is required for multipla_escolha')
    }
    const cfg = asObject(configAtividade)
    const opcoes = Array.isArray(cfg.opcoes) ? cfg.opcoes.map(asObject) : []
    const opcaoId = value.opcaoId.trim()
    if (!opcoes.some((opcao) => opcao.id === opcaoId)) httpError(400, 'opcaoId is not configured for atividade')
    return { tipo: 'opcao_unica', opcaoId }
  }

  httpError(400, 'atividade tipo is not supported')
}
