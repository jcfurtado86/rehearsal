import type { FieldMap } from '../db/mapper'

/** API ↔ DB mapping for `salas_configuracoes` (read + list responses). */
export const salaConfiguracaoApiFieldMap: FieldMap = {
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
export const salaConfiguracaoWriteFieldMap: FieldMap = {
  avatarId: 'avatar_id',
  promptSistema: 'prompt_sistema',
  imagemFundo: 'imagem_fundo',
  modo: 'modo',
  configExtra: 'config_extra',
  microfonePermitido: 'microfone_permitido',
  pontuacaoHabilitada: 'pontuacao_habilitada'
}
