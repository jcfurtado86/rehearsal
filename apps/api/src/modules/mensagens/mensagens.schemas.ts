import { z } from 'zod'
import { MensagemInputSchema, MensagemSchema } from '@talkora/shared'

/** Global POST /mensagens — `salaId` required in body. */
export const createMensagemGlobalBodySchema = MensagemInputSchema.extend({
  salaId: z.string().min(1)
})

export const createMensagemNestedBodySchema = MensagemInputSchema

export const patchMensagemBodySchema = MensagemInputSchema

export const mensagemResponseSchema = MensagemSchema
