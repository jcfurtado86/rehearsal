export type RespostaAtividadePayload =
  | { tipo: 'texto'; valor: string }
  | { tipo: 'opcao_unica'; opcaoId: string }

export type AvaliacaoConfig =
  | { modo: 'sem_gabarito' }
  | {
      modo: 'com_gabarito'
      gabarito?: unknown
      feedbackCorreto?: string
      feedbackIncorreto?: string
    }

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  return {}
}

export function getAvaliacao(configAtividade: unknown): AvaliacaoConfig {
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

export function evaluateResposta(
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
