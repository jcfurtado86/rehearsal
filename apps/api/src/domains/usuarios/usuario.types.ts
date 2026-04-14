import type { z } from 'zod';

import {
  atualizarUsuarioSchema,
  criarUsuarioSchema,
  listarUsuariosQuerySchema,
  usuarioIdSchema,
  usuarioSchema,
} from './usuario.schemas';

export type UsuarioIdParams = z.infer<typeof usuarioIdSchema>;
export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>;
export type CriarUsuarioInput = z.infer<typeof criarUsuarioSchema>;
export type AtualizarUsuarioInput = z.infer<typeof atualizarUsuarioSchema>;
export type Usuario = z.infer<typeof usuarioSchema>;
