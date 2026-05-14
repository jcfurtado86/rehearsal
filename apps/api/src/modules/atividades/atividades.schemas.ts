import { z } from 'zod'

export const atividadeCreateBodySchema = z.record(z.string(), z.unknown())

export const salaAtividadesReplaceBodySchema = z.object({
  atividadeIds: z.array(z.string().min(1)).default([])
})
