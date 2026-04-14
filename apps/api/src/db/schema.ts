import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const modosSala = pgTable('modos_sala', {
  modo: text('modo').primaryKey(),
  descricao: text('descricao'),
});

export const tiposAtividade = pgTable('tipos_atividade', {
  tipo: text('tipo').primaryKey(),
  descricao: text('descricao'),
  condicoes: jsonb('condicoes'),
});

export const papeisMensagem = pgTable('papeis_mensagem', {
  papel: text('papel').primaryKey(),
  descricao: text('descricao'),
});

export const usuarios = pgTable(
  'usuarios',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    nome: varchar('nome', { length: 255 }).notNull(),
    descricao: text('descricao'),
    email: varchar('email', { length: 255 }).notNull().unique(),
    senhaHash: text('senha_hash').notNull(),
    ativo: boolean('ativo').notNull().default(true),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('idx_usuarios_ativo').on(table.ativo)],
);

export const avatares = pgTable(
  'avatares',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    nome: varchar('nome', { length: 255 }).notNull().unique(),
    nomeModelo: varchar('nome_modelo', { length: 255 }).notNull(),
    descricao: text('descricao'),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  () => [],
);

export const salas = pgTable(
  'salas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    donoId: uuid('dono_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'restrict' }),
    nome: varchar('nome', { length: 255 }).notNull(),
    hashConvite: varchar('hash_convite', { length: 128 }).notNull().unique(),
    duracaoMinutos: integer('duracao_minutos'),
    ativo: boolean('ativo').notNull().default(true),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('idx_salas_dono_id').on(table.donoId), index('idx_salas_ativo').on(table.ativo)],
);

export const salasConfiguracoes = pgTable(
  'salas_configuracoes',
  {
    salaId: uuid('sala_id')
      .primaryKey()
      .references(() => salas.id, { onDelete: 'cascade' }),
    avatarId: uuid('avatar_id')
      .notNull()
      .references(() => avatares.id, { onDelete: 'restrict' }),
    promptSistema: text('prompt_sistema').notNull(),
    modo: text('modo')
      .notNull()
      .default('api')
      .references(() => modosSala.modo),
    configExtra: jsonb('config_extra'),
    microfonePermitido: boolean('microfone_permitido').notNull().default(true),
    pontuacaoHabilitada: boolean('pontuacao_habilitada').notNull().default(false),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('idx_salas_configuracoes_avatar_id').on(table.avatarId)],
);

export const salasParticipantes = pgTable(
  'salas_participantes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    salaId: uuid('sala_id')
      .notNull()
      .references(() => salas.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    pontuacaoFinal: numeric('pontuacao_final', { precision: 5, scale: 2 }),
    entrouEm: timestamp('entrou_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    concluidoEm: timestamp('concluido_em', { withTimezone: true, mode: 'date' }),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('salas_participantes_sala_id_usuario_id_unique').on(table.salaId, table.usuarioId),
    index('idx_salas_participantes_sala_id').on(table.salaId),
    index('idx_salas_participantes_usuario_id').on(table.usuarioId),
  ],
);

export const atividades = pgTable(
  'atividades',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    salaId: uuid('sala_id')
      .notNull()
      .references(() => salas.id, { onDelete: 'cascade' }),
    titulo: varchar('titulo', { length: 255 }).notNull(),
    tipo: text('tipo')
      .notNull()
      .default('texto_com_pergunta')
      .references(() => tiposAtividade.tipo),
    ordem: integer('ordem').notNull().default(0),
    configAtividade: jsonb('config_atividade')
      .notNull()
      .default(sql`'{}'::jsonb`),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('atividades_sala_id_ordem_unique').on(table.salaId, table.ordem),
    index('idx_atividades_sala_id').on(table.salaId),
  ],
);

export const atividadesSubmissoes = pgTable(
  'atividades_submissoes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    atividadeId: uuid('atividade_id')
      .notNull()
      .references(() => atividades.id, { onDelete: 'cascade' }),
    participanteId: uuid('participante_id')
      .notNull()
      .references(() => salasParticipantes.id, { onDelete: 'cascade' }),
    resposta: text('resposta').notNull(),
    pontuacao: numeric('pontuacao', { precision: 5, scale: 2 }),
    submetidoEm: timestamp('submetido_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('atividades_submissoes_atividade_id_participante_id_unique').on(
      table.atividadeId,
      table.participanteId,
    ),
    index('idx_atividades_submissoes_atividade_id').on(table.atividadeId),
    index('idx_atividades_submissoes_participante_id').on(table.participanteId),
  ],
);

export const mensagensChat = pgTable(
  'mensagens_chat',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    salaId: uuid('sala_id')
      .notNull()
      .references(() => salas.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id').references(() => usuarios.id, { onDelete: 'set null' }),
    avatarId: uuid('avatar_id').references(() => avatares.id, { onDelete: 'set null' }),
    papel: text('papel')
      .notNull()
      .references(() => papeisMensagem.papel),
    conteudo: text('conteudo').notNull(),
    criadoEm: timestamp('criado_em', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      'chk_mensagem_autor',
      sql`(
        (${table.papel} = 'usuario'    AND ${table.usuarioId} IS NOT NULL AND ${table.avatarId} IS NULL) OR
        (${table.papel} = 'assistente' AND ${table.avatarId}  IS NOT NULL AND ${table.usuarioId} IS NULL) OR
        (${table.papel} = 'sistema'    AND ${table.usuarioId} IS NULL     AND ${table.avatarId} IS NULL)
      )`,
    ),
    index('idx_mensagens_chat_sala_id').on(table.salaId),
    index('idx_mensagens_chat_usuario_id').on(table.usuarioId),
    index('idx_mensagens_chat_avatar_id').on(table.avatarId),
    index('idx_mensagens_chat_sala_criado').on(table.salaId, table.criadoEm),
  ],
);
