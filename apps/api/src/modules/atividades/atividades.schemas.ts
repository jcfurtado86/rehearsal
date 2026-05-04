import { z } from 'zod'

export const atividadeCreateBodySchema = z.record(z.string(), z.unknown())
