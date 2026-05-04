import { z } from 'zod'

export const listQuerySchema = z.object({
  id: z.union([z.string(), z.array(z.string())]).optional(),
  page: z.string().optional(),
  current: z.string().optional(),
  perPage: z.string().optional(),
  pageSize: z.string().optional(),
  _start: z.string().optional(),
  _end: z.string().optional(),
  _sort: z.string().optional(),
  _order: z.string().optional()
})

export const idParamSchema = z.object({
  id: z.string().min(1)
})

/** Must match CRUD `GET /salas/:id` param name so the radix tree stays consistent. */
export const salaScopedParamSchema = z.object({
  id: z.string().min(1)
})
