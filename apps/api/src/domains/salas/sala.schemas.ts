import { z } from 'zod';

export const salaIdSchema = z.object({
  id: z.uuid(),
});

export const listarSalasQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const criarSalaSchema = z.object({
  donoId: z.uuid(),
  nome: z.string().min(1).max(255),
  hashConvite: z.string().min(1).max(128),
  duracaoMinutos: z.number().int().positive().optional(),
  ativo: z.boolean().optional(),
});

export const atualizarSalaSchema = z
  .object({
    donoId: z.uuid().optional(),
    nome: z.string().min(1).max(255).optional(),
    hashConvite: z.string().min(1).max(128).optional(),
    duracaoMinutos: z.number().int().positive().nullable().optional(),
    ativo: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  });

export const salaSchema = z.object({
  id: z.uuid(),
  donoId: z.uuid(),
  nome: z.string(),
  hashConvite: z.string(),
  duracaoMinutos: z.number().int().nullable(),
  ativo: z.boolean(),
  criadoEm: z.date(),
  atualizadoEm: z.date(),
});
