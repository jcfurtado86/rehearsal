import { z } from 'zod'

export const configuracaoWriteBodySchema = z.record(z.string(), z.unknown())

const participanteBase = z.object({
  id: z.unknown(),
  salaId: z.unknown(),
  usuarioId: z.unknown(),
  pontuacaoFinal: z.unknown(),
  entrouEm: z.unknown(),
  concluidoEm: z.unknown(),
  criadoEm: z.unknown().optional(),
  atualizadoEm: z.unknown().optional()
})

export const participanteWithDeadlineResponseSchema = participanteBase.extend({
  deadlineEm: z.string().nullable()
}).loose()
