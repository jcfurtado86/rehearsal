import { z } from 'zod'

export const submissaoCreateBodySchema = z.object({
  atividadeId: z.string().min(1),
  resposta: z.unknown()
})
