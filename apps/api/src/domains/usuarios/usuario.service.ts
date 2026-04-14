import { asc, eq } from 'drizzle-orm';

import { db } from '../../db';
import { usuarios } from '../../db/schema';
import type { AtualizarUsuarioInput, CriarUsuarioInput, ListarUsuariosQuery, Usuario } from './usuario.types';

function toUsuario(row: typeof usuarios.$inferSelect): Usuario {
  return {
    id: row.id,
    nome: row.nome,
    descricao: row.descricao,
    email: row.email,
    ativo: row.ativo,
    criadoEm: row.criadoEm,
    atualizadoEm: row.atualizadoEm,
  };
}

export async function criarUsuario(input: CriarUsuarioInput): Promise<Usuario> {
  const [row] = await db
    .insert(usuarios)
    .values({
      nome: input.nome,
      descricao: input.descricao,
      email: input.email,
      senhaHash: input.senhaHash,
      ativo: input.ativo ?? true,
    })
    .returning();

  return toUsuario(row);
}

export async function listarUsuarios(query: ListarUsuariosQuery): Promise<Usuario[]> {
  const rows = await db
    .select()
    .from(usuarios)
    .orderBy(asc(usuarios.criadoEm))
    .limit(query.limit)
    .offset(query.offset);

  return rows.map(toUsuario);
}

export async function buscarUsuarioPorId(id: string): Promise<Usuario | null> {
  const [row] = await db.select().from(usuarios).where(eq(usuarios.id, id)).limit(1);

  return row ? toUsuario(row) : null;
}

export async function atualizarUsuario(id: string, input: AtualizarUsuarioInput): Promise<Usuario | null> {
  const [row] = await db
    .update(usuarios)
    .set({
      nome: input.nome,
      descricao: input.descricao,
      email: input.email,
      senhaHash: input.senhaHash,
      ativo: input.ativo,
      atualizadoEm: new Date(),
    })
    .where(eq(usuarios.id, id))
    .returning();

  return row ? toUsuario(row) : null;
}

export async function deletarUsuario(id: string): Promise<Usuario | null> {
  const [row] = await db.delete(usuarios).where(eq(usuarios.id, id)).returning();

  return row ? toUsuario(row) : null;
}
