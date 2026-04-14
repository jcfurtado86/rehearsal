import type { z } from 'zod';

import {
  atualizarSalaSchema,
  criarSalaSchema,
  listarSalasQuerySchema,
  salaIdSchema,
  salaSchema,
} from './sala.schemas';

export type SalaIdParams = z.infer<typeof salaIdSchema>;
export type ListarSalasQuery = z.infer<typeof listarSalasQuerySchema>;
export type CriarSalaInput = z.infer<typeof criarSalaSchema>;
export type AtualizarSalaInput = z.infer<typeof atualizarSalaSchema>;
export type Sala = z.infer<typeof salaSchema>;
