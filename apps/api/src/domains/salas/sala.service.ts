import { asc, eq } from 'drizzle-orm';

import { db } from '../../db';
import { salas } from '../../db/schema';
import type { AtualizarSalaInput, CriarSalaInput, ListarSalasQuery, Sala } from './sala.types';

function toSala(row: typeof salas.$inferSelect): Sala {
  return {
    id: row.id,
    donoId: row.donoId,
    nome: row.nome,
    hashConvite: row.hashConvite,
    duracaoMinutos: row.duracaoMinutos,
    ativo: row.ativo,
    criadoEm: row.criadoEm,
    atualizadoEm: row.atualizadoEm,
  };
}

export async function criarSala(input: CriarSalaInput): Promise<Sala> {
  const [row] = await db
    .insert(salas)
    .values({
      donoId: input.donoId,
      nome: input.nome,
      hashConvite: input.hashConvite,
      duracaoMinutos: input.duracaoMinutos,
      ativo: input.ativo ?? true,
    })
    .returning();

  return toSala(row);
}

export async function listarSalas(query: ListarSalasQuery): Promise<Sala[]> {
  const rows = await db
    .select()
    .from(salas)
    .orderBy(asc(salas.criadoEm))
    .limit(query.limit)
    .offset(query.offset);

  return rows.map(toSala);
}

export async function buscarSalaPorId(id: string): Promise<Sala | null> {
  const [row] = await db.select().from(salas).where(eq(salas.id, id)).limit(1);

  return row ? toSala(row) : null;
}

export async function atualizarSala(id: string, input: AtualizarSalaInput): Promise<Sala | null> {
  const [row] = await db
    .update(salas)
    .set({
      donoId: input.donoId,
      nome: input.nome,
      hashConvite: input.hashConvite,
      duracaoMinutos: input.duracaoMinutos,
      ativo: input.ativo,
      atualizadoEm: new Date(),
    })
    .where(eq(salas.id, id))
    .returning();

  return row ? toSala(row) : null;
}

export async function deletarSala(id: string): Promise<Sala | null> {
  const [row] = await db.delete(salas).where(eq(salas.id, id)).returning();

  return row ? toSala(row) : null;
}
