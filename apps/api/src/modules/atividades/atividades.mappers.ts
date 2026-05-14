export const atividadeFieldMap = {
  titulo: 'titulo',
  tipo: 'tipo',
  configAtividade: 'config_atividade'
} as const satisfies Record<string, string>

export const salaAtividadeFieldMap = {
  salaId: 'sala_id',
  atividadeId: 'atividade_id',
  ordem: 'ordem',
  ativo: 'ativo'
} as const satisfies Record<string, string>

export const salaAtividadeApiFieldMap = {
  ...atividadeFieldMap,
  salaAtividadeId: 'sala_atividade_id',
  atividadeId: 'atividade_id',
  salaId: 'sala_id',
  ordem: 'ordem',
  ativo: 'ativo'
} as const satisfies Record<string, string>
