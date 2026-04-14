import { z } from 'zod';

export const usuarioIdSchema = z.object({
  id: z.string().uuid(),
});

export const listarUsuariosQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const criarUsuarioSchema = z.object({
  nome: z.string().min(1).max(255),
  descricao: z.string().max(2000).optional(),
  email: z.email().max(255),
  senhaHash: z.string().min(1),
  ativo: z.boolean().optional(),
});

export const atualizarUsuarioSchema = z
  .object({
    nome: z.string().min(1).max(255).optional(),
    descricao: z.string().max(2000).nullable().optional(),
    email: z.email().max(255).optional(),
    senhaHash: z.string().min(1).optional(),
    ativo: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  });

export const usuarioSchema = z.object({
  id: z.uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  email: z.email(),
  ativo: z.boolean(),
  criadoEm: z.date(),
  atualizadoEm: z.date(),
});
